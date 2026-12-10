import { signal } from "@lit-labs/signals"
import { describeEvent, parseMidiMessage, type MidiEvent } from "./messages.js"

export interface MidiInputInfo {
    id: string
    name: string
    manufacturer: string
    state: MIDIPortDeviceState
}

export const midiSupported = typeof navigator.requestMIDIAccess === "function"

/**
 * Listens to every connected MIDI input (and any plugged in later)
 * and forwards parsed events to a single callback.
 */
export class MidiInputs {
    readonly inputs = signal<ReadonlyArray<MidiInputInfo>>([])
    /** Last message received, human readable, for finding out what a button sends */
    readonly lastMessage = signal("")

    #access?: MIDIAccess
    #onEvent: (e: MidiEvent) => void

    constructor(onEvent: (e: MidiEvent) => void) {
        this.#onEvent = onEvent
    }

    async connect() {
        this.#access = await navigator.requestMIDIAccess()
        this.#access.addEventListener("statechange", this.#refresh)
        this.#refresh()
    }

    #refresh = () => {
        if (!this.#access)
            return
        const inputs = Array.from(this.#access.inputs.values())
        for (const input of inputs) {
            // The same listener reference is only registered once, so re-adding on every statechange is safe.
            // Adding a midimessage listener also opens the port.
            input.addEventListener("midimessage", this.#handleMessage)
        }
        this.inputs.set(inputs.map(i => ({
            id: i.id,
            name: i.name ?? "Unknown device",
            manufacturer: i.manufacturer ?? "",
            state: i.state,
        })))
    }

    #handleMessage = (ev: MIDIMessageEvent) => {
        if (!ev.data)
            return
        // Ignore clock / active sensing, which some devices send many times per second
        if (ev.data[0] >= 0xf8)
            return
        const event = parseMidiMessage(ev.data)
        this.lastMessage.set(event ? describeEvent(event) : `unhandled: ${toHex(ev.data)}`)
        if (event)
            this.#onEvent(event)
    }
}

function toHex(data: Uint8Array) {
    return Array.from(data, b => b.toString(16).padStart(2, "0")).join(" ")
}
