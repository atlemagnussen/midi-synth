export type MidiEvent =
    | { type: "noteon", channel: number, note: number, velocity: number }
    | { type: "noteoff", channel: number, note: number }
    | { type: "cc", channel: number, controller: number, value: number }
    | { type: "pitchbend", channel: number, value: number } // -1..1

export const CC_SUSTAIN = 64
export const CC_ALL_SOUND_OFF = 120
export const CC_ALL_NOTES_OFF = 123

/** Parse a raw channel-voice message. Returns undefined for anything we don't handle (clock, sysex, aftertouch...). */
export function parseMidiMessage(data: Uint8Array): MidiEvent | undefined {
    if (data.length < 3)
        return undefined

    const status = data[0] & 0xf0
    const channel = data[0] & 0x0f

    switch (status) {
        case 0x90:
            // Many keyboards send note-on with velocity 0 instead of note-off
            if (data[2] > 0)
                return { type: "noteon", channel, note: data[1], velocity: data[2] }
            return { type: "noteoff", channel, note: data[1] }
        case 0x80:
            return { type: "noteoff", channel, note: data[1] }
        case 0xb0:
            return { type: "cc", channel, controller: data[1], value: data[2] }
        case 0xe0: {
            const raw = (data[2] << 7) | data[1] // 0..16383, centre 8192
            return { type: "pitchbend", channel, value: (raw - 8192) / 8192 }
        }
    }
    return undefined
}

export function describeEvent(e: MidiEvent) {
    const ch = `ch${e.channel + 1}`
    switch (e.type) {
        case "noteon": return `${ch} note on ${noteName(e.note)} (${e.note}) velocity ${e.velocity}`
        case "noteoff": return `${ch} note off ${noteName(e.note)} (${e.note})`
        case "cc": return `${ch} CC ${e.controller} = ${e.value}`
        case "pitchbend": return `${ch} pitch bend ${e.value.toFixed(2)}`
    }
}

export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
export function noteName(note: number) {
    return `${NOTE_NAMES[note % 12]}${Math.floor(note / 12) - 1}`
}
