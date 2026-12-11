import { signal } from "@lit-labs/signals"
import type { AudioEngine } from "./audio/audioEngine.js"
import type { Instrument, InstrumentDefinition } from "./instruments/instrument.js"
import { CC_ALL_NOTES_OFF, CC_ALL_SOUND_OFF, CC_SUSTAIN, type MidiEvent } from "./midi/messages.js"

const PITCH_BEND_RANGE = 2 // semitones

/**
 * Routes note events from any source (MIDI, computer keyboard, on-screen piano)
 * to the current instrument. Handles sustain pedal and pitch bend so instruments don't have to.
 */
export class Player {
    /** Keys currently held down, for display */
    readonly heldNotes = signal<ReadonlySet<number>>(new Set())
    readonly sustainPedal = signal(false)
    readonly instrument

    #engine: AudioEngine
    #held = new Set<number>()
    /** Released while the pedal was down, still sounding */
    #sustained = new Set<number>()
    #bend = 0
    #noteListeners = new Set<(note: number, velocity: number) => void>()

    constructor(engine: AudioEngine, definition: InstrumentDefinition) {
        this.#engine = engine
        this.instrument = signal<Instrument>(definition.create(engine.context, engine.input))
    }

    get #instrument() {
        return this.instrument.get()
    }

    /** Get told about every note played, from any source. Returns an unsubscribe function. */
    onNoteOn(listener: (note: number, velocity: number) => void) {
        this.#noteListeners.add(listener)
        return () => { this.#noteListeners.delete(listener) }
    }

    setInstrument(definition: InstrumentDefinition) {
        this.#instrument.allNotesOff()
        this.#instrument.dispose?.()
        this.#sustained.clear()
        const instrument = definition.create(this.#engine.context, this.#engine.input)
        instrument.setPitchBend(this.#bend)
        this.instrument.set(instrument)
    }

    handleMidi = (e: MidiEvent) => {
        switch (e.type) {
            case "noteon":
                this.noteOn(e.note, e.velocity / 127)
                break
            case "noteoff":
                this.noteOff(e.note)
                break
            case "pitchbend":
                this.#bend = e.value * PITCH_BEND_RANGE
                this.#instrument.setPitchBend(this.#bend)
                break
            case "cc":
                if (e.controller === CC_SUSTAIN)
                    this.setSustain(e.value >= 64)
                else if (e.controller === CC_ALL_NOTES_OFF || e.controller === CC_ALL_SOUND_OFF)
                    this.panic()
                break
        }
    }

    noteOn(note: number, velocity: number) {
        this.#sustained.delete(note)
        this.#held.add(note)
        this.#instrument.noteOn(note, velocity)
        this.#publish()
        for (const listener of this.#noteListeners)
            listener(note, velocity)
    }

    noteOff(note: number) {
        if (!this.#held.delete(note))
            return
        if (this.sustainPedal.get())
            this.#sustained.add(note)
        else
            this.#instrument.noteOff(note)
        this.#publish()
    }

    setSustain(down: boolean) {
        if (down === this.sustainPedal.get())
            return
        this.sustainPedal.set(down)
        if (!down) {
            for (const note of this.#sustained)
                this.#instrument.noteOff(note)
            this.#sustained.clear()
        }
    }

    /** Stop everything, e.g. after a stuck note */
    panic() {
        this.#held.clear()
        this.#sustained.clear()
        this.sustainPedal.set(false)
        this.#instrument.allNotesOff()
        this.#publish()
    }

    #publish() {
        this.heldNotes.set(new Set(this.#held))
    }
}
