/**
 * Anything that can be played. The player handles MIDI details (sustain pedal, channels, ...)
 * so an instrument only needs to start and stop notes.
 */
export interface Instrument {
    /** velocity 0..1 */
    noteOn(note: number, velocity: number): void
    noteOff(note: number): void
    /** semitones, positive or negative */
    setPitchBend(semitones: number): void
    /** release everything (graceful) */
    allNotesOff(): void
    dispose?(): void
}

export interface InstrumentDefinition {
    id: string
    name: string
    create(context: AudioContext, output: AudioNode): Instrument
}

export function midiToFrequency(note: number) {
    return 440 * 2 ** ((note - 69) / 12)
}
