import { signal } from "@lit-labs/signals"
import { holdAt } from "../audio/params.js"
import { loadSample } from "../audio/sampleCache.js"
import type { Instrument, LoadState } from "./instrument.js"

export interface SampleSet {
    /** MIDI note -> URL of a recording of that note. Notes in between are pitch-shifted from the nearest one. */
    samples: ReadonlyMap<number, string>
    /** seconds to fade out after key release (the damper) */
    release: number
    /** per-voice level */
    gain?: number
    /** 0 = ignore velocity, 1 = fully velocity dependent */
    velocitySensitivity?: number
    /** Soft notes sound darker: lowpass cutoff in Hz at velocity 0 and 1 */
    brightness?: { min: number, max: number }
}

/** One sounding note: buffer source -> optional filter -> amp -> output */
class SampleVoice {
    #context: AudioContext
    #source: AudioBufferSourceNode
    #amp: GainNode
    /** cents between the recorded note and the note played */
    #offset: number

    constructor(context: AudioContext, output: AudioNode, set: SampleSet, buffer: AudioBuffer, offsetCents: number, velocity: number, bendCents: number) {
        this.#context = context
        this.#offset = offsetCents

        const sens = set.velocitySensitivity ?? 0.8
        const level = (set.gain ?? 0.5) * ((1 - sens) + sens * velocity * velocity)

        this.#amp = new GainNode(context, { gain: level })
        this.#amp.connect(output)

        let head: AudioNode = this.#amp
        if (set.brightness) {
            const { min, max } = set.brightness
            const cutoff = min * (max / min) ** velocity
            const filter = new BiquadFilterNode(context, { type: "lowpass", frequency: cutoff, Q: 0.5 })
            filter.connect(this.#amp)
            head = filter
        }

        this.#source = new AudioBufferSourceNode(context, { buffer, detune: offsetCents + bendCents })
        this.#source.connect(head)
        this.#source.onended = () => this.#amp.disconnect()
        this.#source.start()
    }

    setBend(cents: number) {
        this.#source.detune.setTargetAtTime(this.#offset + cents, this.#context.currentTime, 0.005)
    }

    release(seconds: number) {
        const t = this.#context.currentTime
        holdAt(this.#amp.gain, t)
        this.#amp.gain.setTargetAtTime(0, t, seconds / 4)
        this.#source.stop(t + seconds + 0.05)
    }
}

/** Plays recordings, picking the nearest recorded note and shifting its pitch */
export class SampledInstrument implements Instrument {
    readonly loadState

    #context: AudioContext
    #output: AudioNode
    #set: SampleSet
    #buffers = new Map<number, AudioBuffer>()
    #voices = new Map<number, SampleVoice>()
    #bendCents = 0

    constructor(context: AudioContext, output: AudioNode, set: SampleSet) {
        this.#context = context
        this.#output = output
        this.#set = set
        this.loadState = signal<LoadState>({ loaded: 0, total: set.samples.size })
        this.#load()
    }

    async #load() {
        let loaded = 0
        const errors: string[] = []
        await Promise.all([...this.#set.samples].map(async ([note, url]) => {
            try {
                this.#buffers.set(note, await loadSample(this.#context, url))
                loaded++
            } catch (err) {
                errors.push(err instanceof Error ? err.message : String(err))
            }
            this.loadState.set({ loaded, total: this.#set.samples.size, error: errors[0] })
        }))
    }

    #nearest(note: number) {
        let best: [number, AudioBuffer] | undefined
        for (const entry of this.#buffers) {
            if (!best || Math.abs(entry[0] - note) < Math.abs(best[0] - note))
                best = entry
        }
        return best
    }

    noteOn(note: number, velocity: number) {
        const nearest = this.#nearest(note)
        if (!nearest)
            return // nothing loaded yet
        const [sampleNote, buffer] = nearest
        this.#voices.get(note)?.release(0.03)
        const voice = new SampleVoice(this.#context, this.#output, this.#set, buffer, (note - sampleNote) * 100, velocity, this.#bendCents)
        this.#voices.set(note, voice)
    }

    noteOff(note: number) {
        this.#voices.get(note)?.release(this.#set.release)
        this.#voices.delete(note)
    }

    setPitchBend(semitones: number) {
        this.#bendCents = semitones * 100
        for (const voice of this.#voices.values())
            voice.setBend(this.#bendCents)
    }

    allNotesOff() {
        for (const voice of this.#voices.values())
            voice.release(this.#set.release)
        this.#voices.clear()
    }

    dispose() {
        this.allNotesOff()
    }
}
