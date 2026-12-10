import { signal } from "@lit-labs/signals"
import type { Player } from "../player.js"

/**
 * Play with the computer keyboard when no MIDI device is around.
 * Uses physical key positions (KeyboardEvent.code) so it works on any layout:
 *
 *    W E   T Y U   O P
 *   A S D F G H J K L ; '      Z / X = octave down / up
 */
const KEY_TO_SEMITONE: Record<string, number> = {
    KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7,
    KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15,
    Semicolon: 16, Quote: 17,
}

export class ComputerKeyboard {
    /** MIDI note of the A key */
    readonly baseNote = signal(60)

    #player: Player
    /** key code -> note it started, so octave changes mid-press don't leave stuck notes */
    #down = new Map<string, number>()

    constructor(player: Player) {
        this.#player = player
    }

    attach() {
        window.addEventListener("keydown", this.#onKeyDown)
        window.addEventListener("keyup", this.#onKeyUp)
        window.addEventListener("blur", this.#releaseAll)
    }

    detach() {
        window.removeEventListener("keydown", this.#onKeyDown)
        window.removeEventListener("keyup", this.#onKeyUp)
        window.removeEventListener("blur", this.#releaseAll)
        this.#releaseAll()
    }

    #onKeyDown = (e: KeyboardEvent) => {
        if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTyping(e))
            return

        if (e.code === "KeyZ" || e.code === "KeyX") {
            const shift = e.code === "KeyZ" ? -12 : 12
            this.baseNote.set(Math.min(96, Math.max(24, this.baseNote.get() + shift)))
            return
        }

        const semitone = KEY_TO_SEMITONE[e.code]
        if (semitone === undefined || this.#down.has(e.code))
            return
        const note = this.baseNote.get() + semitone
        this.#down.set(e.code, note)
        this.#player.noteOn(note, 0.8)
    }

    #onKeyUp = (e: KeyboardEvent) => {
        const note = this.#down.get(e.code)
        if (note === undefined)
            return
        this.#down.delete(e.code)
        this.#player.noteOff(note)
    }

    #releaseAll = () => {
        for (const note of this.#down.values())
            this.#player.noteOff(note)
        this.#down.clear()
    }
}

function isTyping(e: KeyboardEvent) {
    const el = e.composedPath()[0]
    return el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))
}
