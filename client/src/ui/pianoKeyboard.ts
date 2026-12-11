import { css, html, LitElement } from "lit"
import { customElement, property } from "lit/decorators.js"
import { classMap } from "lit/directives/class-map.js"
import { styleMap } from "lit/directives/style-map.js"

const BLACK = new Set([1, 3, 6, 8, 10])
const isBlack = (note: number) => BLACK.has(note % 12)

/** A key marked by a lesson: "now" = play this, "next" = coming up */
export interface KeyMark {
    kind: "now" | "next"
    label?: string
    /** smaller second line, e.g. finger number */
    sub?: string
}

export interface NoteEventDetail {
    note: number
}

/**
 * On-screen piano. Shows active notes and can be played with mouse/touch.
 * Emits `note-down` / `note-up` with { note }.
 */
@customElement("piano-keyboard")
export class PianoKeyboard extends LitElement {
    static styles = css`
        :host {
            display: block;
            user-select: none;
            touch-action: none;
        }
        .keys {
            position: relative;
            display: flex;
            height: 10rem;
        }
        .key {
            box-sizing: border-box;
            cursor: pointer;
        }
        .white {
            flex: 1;
            background: #f4f4f4;
            border: 1px solid #333;
            border-radius: 0 0 4px 4px;
        }
        .black {
            position: absolute;
            top: 0;
            height: 62%;
            background: #222;
            border-radius: 0 0 3px 3px;
            z-index: 1;
        }
        .white.target {
            background: var(--wa-color-success-fill-loud, #22c55e);
        }
        .black.target {
            background: var(--wa-color-success-fill-normal, #15803d);
        }
        .white.upcoming {
            background: color-mix(in srgb, var(--wa-color-success-fill-loud, #22c55e) 30%, #f4f4f4);
        }
        .black.upcoming {
            background: color-mix(in srgb, var(--wa-color-success-fill-loud, #22c55e) 45%, #222);
        }
        .keys .key.wrong {
            background: var(--wa-color-danger-fill-loud, #ef4444);
        }
        .white.active {
            background: var(--wa-color-brand-fill-loud, #3b82f6);
        }
        .black.active {
            background: var(--wa-color-brand-fill-normal, #1d4ed8);
        }
        .key {
            display: flex;
            align-items: flex-end;
            justify-content: center;
        }
        .mark {
            display: flex;
            flex-direction: column;
            align-items: center;
            margin-bottom: 0.6rem;
            font-weight: 700;
            font-size: 0.9rem;
            line-height: 1.15;
            color: #fff;
            pointer-events: none;
            white-space: nowrap;
        }
        .mark small {
            font-weight: 400;
            font-size: 0.75rem;
            opacity: 0.85;
        }
        .white.upcoming .mark {
            color: #14532d;
        }
        .c-label {
            position: absolute;
            bottom: 4px;
            font-size: 0.65rem;
            color: #666;
            pointer-events: none;
            transform: translateX(4px);
        }
    `

    /** lowest MIDI note shown, should be a white key */
    @property({ type: Number })
    from = 36

    /** highest MIDI note shown, should be a white key */
    @property({ type: Number })
    to = 96

    @property({ attribute: false })
    active: ReadonlySet<number> = new Set()

    /** keys marked by a lesson */
    @property({ attribute: false })
    highlights: ReadonlyMap<number, KeyMark> = new Map()

    /** keys to flash as a mistake */
    @property({ attribute: false })
    wrong: ReadonlySet<number> = new Set()

    /** pointerId -> note */
    #pointers = new Map<number, number>()

    #down(e: PointerEvent, note: number) {
        e.preventDefault()
        ;(e.target as HTMLElement).releasePointerCapture?.(e.pointerId)
        this.#pointers.set(e.pointerId, note)
        this.#emit("note-down", note)
    }

    #up(e: PointerEvent) {
        const note = this.#pointers.get(e.pointerId)
        if (note === undefined)
            return
        this.#pointers.delete(e.pointerId)
        this.#emit("note-up", note)
    }

    /** Glissando: dragging across keys while pressed */
    #enter(e: PointerEvent, note: number) {
        const current = this.#pointers.get(e.pointerId)
        if (current === undefined || current === note)
            return
        this.#emit("note-up", current)
        this.#pointers.set(e.pointerId, note)
        this.#emit("note-down", note)
    }

    #emit(type: string, note: number) {
        this.dispatchEvent(new CustomEvent<NoteEventDetail>(type, { detail: { note }, bubbles: true, composed: true }))
    }

    #renderMark(mark?: KeyMark) {
        if (!mark?.label && !mark?.sub)
            return null
        return html`<span class="mark">${mark.label}${mark.sub ? html`<small>${mark.sub}</small>` : null}</span>`
    }

    render() {
        const notes: number[] = []
        for (let n = this.from; n <= this.to; n++)
            notes.push(n)
        const whiteCount = notes.filter(n => !isBlack(n)).length
        const whiteWidth = 100 / whiteCount

        let whiteIndex = 0
        const keys = notes.map(note => {
            const black = isBlack(note)
            const style = black
                ? { left: `${whiteIndex * whiteWidth - whiteWidth * 0.3}%`, width: `${whiteWidth * 0.6}%` }
                : {}
            const label = !black && note % 12 === 0
                ? html`<span class="c-label" style=${styleMap({ left: `${whiteIndex * whiteWidth}%` })}>C${note / 12 - 1}</span>`
                : null
            if (!black)
                whiteIndex++
            return html`
                <div
                    class=${classMap({
                        key: true,
                        black,
                        white: !black,
                        active: this.active.has(note),
                        target: this.highlights.get(note)?.kind === "now",
                        upcoming: this.highlights.get(note)?.kind === "next",
                        wrong: this.wrong.has(note),
                    })}
                    style=${styleMap(style)}
                    @pointerdown=${(e: PointerEvent) => this.#down(e, note)}
                    @pointerenter=${(e: PointerEvent) => this.#enter(e, note)}
                >${this.#renderMark(this.highlights.get(note))}</div>
                ${label}
            `
        })

        return html`
            <div
                class="keys"
                @pointerup=${this.#up}
                @pointercancel=${this.#up}
                @pointerleave=${this.#up}
            >${keys}</div>
        `
    }
}

declare global {
    interface HTMLElementTagNameMap {
        "piano-keyboard": PianoKeyboard
    }
}
