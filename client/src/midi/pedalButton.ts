import { signal } from "@lit-labs/signals"
import type { MidiEvent } from "./messages.js"

/** A button/knob on the keyboard, identified by what it sends */
export interface ControlBinding {
    kind: "cc" | "note"
    channel: number
    number: number
}

/**
 * latch: press once = pedal down, press again = up (hands stay free)
 * hold: pedal is down while the button is held
 */
export type PedalMode = "latch" | "hold"

const STORAGE_KEY = "midi-synth.pedalButton"

interface Stored {
    binding?: ControlBinding
    mode: PedalMode
}

/**
 * Lets any button on the MIDI keyboard act as the sustain pedal.
 * Assign it with "MIDI learn": call learn(), then press the button.
 */
export class PedalButton {
    readonly binding
    readonly mode
    readonly learning = signal(false)

    #setSustain: (down: boolean) => void
    #isSustainDown: () => boolean

    constructor(setSustain: (down: boolean) => void, isSustainDown: () => boolean) {
        this.#setSustain = setSustain
        this.#isSustainDown = isSustainDown
        const stored = load()
        this.binding = signal<ControlBinding | undefined>(stored.binding)
        this.mode = signal<PedalMode>(stored.mode)
    }

    learn() {
        this.learning.set(true)
    }

    cancelLearn() {
        this.learning.set(false)
    }

    clear() {
        this.binding.set(undefined)
        this.#save()
    }

    setMode(mode: PedalMode) {
        this.mode.set(mode)
        this.#save()
    }

    /** Returns true when the event was used here and should not reach the player */
    handle(e: MidiEvent): boolean {
        if (this.learning.get())
            return this.#learnFrom(e)

        const binding = this.binding.get()
        if (!binding || !matches(binding, e))
            return false

        const pressed = e.type === "cc" ? e.value >= 64 : e.type === "noteon"
        if (this.mode.get() === "hold")
            this.#setSustain(pressed)
        else if (pressed)
            this.#setSustain(!this.#isSustainDown())
        return true
    }

    #learnFrom(e: MidiEvent) {
        let binding: ControlBinding
        if (e.type === "cc")
            binding = { kind: "cc", channel: e.channel, number: e.controller }
        else if (e.type === "noteon")
            binding = { kind: "note", channel: e.channel, number: e.note }
        else
            return false // note-offs etc. pass through, or a key held while learning would get stuck
        this.binding.set(binding)
        this.learning.set(false)
        this.#save()
        return true
    }

    #save() {
        const stored: Stored = { binding: this.binding.get(), mode: this.mode.get() }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stored))
    }
}

function matches(b: ControlBinding, e: MidiEvent) {
    if (e.channel !== b.channel)
        return false
    if (b.kind === "cc")
        return e.type === "cc" && e.controller === b.number
    return (e.type === "noteon" || e.type === "noteoff") && e.note === b.number
}

function load(): Stored {
    try {
        const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "") as Partial<Stored>
        return { binding: stored.binding, mode: stored.mode === "hold" ? "hold" : "latch" }
    } catch {
        return { mode: "latch" }
    }
}

export function describeBinding(b: ControlBinding) {
    return b.kind === "cc"
        ? `controller ${b.number} on channel ${b.channel + 1}`
        : `note ${b.number} on channel ${b.channel + 1}`
}
