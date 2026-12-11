import { signal } from "@lit-labs/signals"

const STORAGE_KEY = "midi-synth.notesOnKeyboard"

/** Show upcoming notes on the on-screen keyboard instead of as a row of note boxes */
export const notesOnKeyboard = signal(localStorage.getItem(STORAGE_KEY) === "true")

export function setNotesOnKeyboard(on: boolean) {
    notesOnKeyboard.set(on)
    localStorage.setItem(STORAGE_KEY, String(on))
}
