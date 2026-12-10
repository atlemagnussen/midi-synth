import { midiToFrequency, type Instrument } from "./instrument.js"

export interface OscillatorSpec {
    type: OscillatorType
    /** frequency multiplier, 2 = one octave up */
    ratio?: number
    /** cents */
    detune?: number
    gain?: number
}

export interface Envelope {
    /** seconds */
    attack: number
    /** seconds to (roughly) reach sustain level */
    decay: number
    /** 0..1 */
    sustain: number
    /** seconds */
    release: number
}

export interface FilterSpec {
    type?: BiquadFilterType
    cutoff: number
    q?: number
    /** Hz added to the cutoff at the peak of the attack, scaled by velocity */
    envAmount?: number
}

export interface SynthPatch {
    oscillators: OscillatorSpec[]
    envelope: Envelope
    filter?: FilterSpec
    /** per-voice level */
    gain?: number
    /** 0 = ignore velocity, 1 = fully velocity dependent */
    velocitySensitivity?: number
}

/** One sounding note: oscillators -> optional filter -> amp envelope -> output */
class Voice {
    #context: AudioContext
    #oscillators: OscillatorNode[] = []
    #amp: GainNode
    #release: number

    constructor(context: AudioContext, output: AudioNode, patch: SynthPatch, note: number, velocity: number, bendCents: number) {
        this.#context = context
        this.#release = patch.envelope.release
        const t = context.currentTime
        const { attack, decay, sustain } = patch.envelope
        const freq = midiToFrequency(note)

        const sens = patch.velocitySensitivity ?? 0.8
        const level = (patch.gain ?? 0.25) * ((1 - sens) + sens * velocity * velocity)

        this.#amp = new GainNode(context, { gain: 0 })
        this.#amp.connect(output)

        let head: AudioNode = this.#amp
        if (patch.filter) {
            const { type = "lowpass", cutoff, q = 1, envAmount = 0 } = patch.filter
            const filter = new BiquadFilterNode(context, { type, frequency: cutoff, Q: q })
            if (envAmount) {
                const peak = Math.min(cutoff + envAmount * velocity, 18000)
                filter.frequency.setValueAtTime(cutoff, t)
                filter.frequency.linearRampToValueAtTime(peak, t + attack)
                filter.frequency.setTargetAtTime(cutoff, t + attack, decay / 3)
            }
            filter.connect(this.#amp)
            head = filter
        }

        for (const spec of patch.oscillators) {
            const osc = new OscillatorNode(context, {
                type: spec.type,
                frequency: freq * (spec.ratio ?? 1),
                detune: (spec.detune ?? 0) + bendCents,
            })
            osc.connect(new GainNode(context, { gain: spec.gain ?? 1 })).connect(head)
            osc.start(t)
            this.#oscillators.push(osc)
        }

        const g = this.#amp.gain
        g.setValueAtTime(0, t)
        g.linearRampToValueAtTime(level, t + attack)
        g.setTargetAtTime(level * sustain, t + attack, decay / 3)
    }

    setBend(cents: number, detunes: number[]) {
        const t = this.#context.currentTime
        this.#oscillators.forEach((osc, i) => osc.detune.setTargetAtTime(detunes[i] + cents, t, 0.005))
    }

    release(seconds = this.#release) {
        const t = this.#context.currentTime
        const g = this.#amp.gain
        holdAt(g, t)
        g.setTargetAtTime(0, t, seconds / 4)
        const stopAt = t + seconds + 0.05
        for (const osc of this.#oscillators)
            osc.stop(stopAt)
        this.#oscillators[0].onended = () => this.#amp.disconnect()
    }
}

/** Freeze an automated param at its current value so a new ramp starts from there (avoids clicks) */
function holdAt(param: AudioParam, t: number) {
    if (typeof param.cancelAndHoldAtTime === "function") {
        param.cancelAndHoldAtTime(t)
    } else {
        // Firefox
        const v = param.value
        param.cancelScheduledValues(t)
        param.setValueAtTime(v, t)
    }
}

/** Polyphonic oscillator synth, one Voice per held note */
export class SubtractiveSynth implements Instrument {
    #context: AudioContext
    #output: AudioNode
    #patch: SynthPatch
    #voices = new Map<number, Voice>()
    #bendCents = 0

    constructor(context: AudioContext, output: AudioNode, patch: SynthPatch) {
        this.#context = context
        this.#output = output
        this.#patch = patch
    }

    noteOn(note: number, velocity: number) {
        // Retriggering a ringing note: fade the old one out quickly
        this.#voices.get(note)?.release(0.03)
        this.#voices.set(note, new Voice(this.#context, this.#output, this.#patch, note, velocity, this.#bendCents))
    }

    noteOff(note: number) {
        this.#voices.get(note)?.release()
        this.#voices.delete(note)
    }

    setPitchBend(semitones: number) {
        this.#bendCents = semitones * 100
        const detunes = this.#patch.oscillators.map(o => o.detune ?? 0)
        for (const voice of this.#voices.values())
            voice.setBend(this.#bendCents, detunes)
    }

    allNotesOff() {
        for (const voice of this.#voices.values())
            voice.release()
        this.#voices.clear()
    }

    dispose() {
        this.allNotesOff()
    }
}
