import { css, html, LitElement, nothing } from "lit"
import { customElement, property, state } from "lit/decorators.js"
import { classMap } from "lit/directives/class-map.js"
import { SignalWatcher } from "@lit-labs/signals"
import type { LessonRun } from "../lessons/lessonRun.js"
import { lessons } from "../lessons/lessons.js"
import { NOTE_NAMES } from "../midi/messages.js"
import { renderStars } from "./stars.js"
import { notesOnKeyboard, setNotesOnKeyboard } from "../lessons/settings.js"

/**
 * Shows one lesson: intro, then the current instruction and progress, then the result.
 * Emits `open-lesson` { id } for "Next lesson" and `close-lesson` for going back to the list.
 */
@customElement("lesson-view")
export class LessonView extends SignalWatcher(LitElement) {
    static styles = css`
        :host {
            display: flex;
            flex-direction: column;
            gap: 1rem;
        }
        h2 {
            margin: 0;
        }
        .intro p {
            margin: 0 0 0.6rem;
            max-width: 60ch;
        }
        .prompt {
            font-size: 1.8em;
            font-weight: 600;
            min-height: 1.3em;
        }
        .prompt .finger {
            font-size: 0.6em;
            font-weight: 400;
            color: var(--wa-color-text-quiet);
        }
        .sequence {
            display: flex;
            flex-wrap: wrap;
            gap: 0.35rem;
        }
        .note {
            min-width: 2rem;
            padding: 0.3rem 0.4rem;
            text-align: center;
            border-radius: 4px;
            border: 1px solid var(--wa-color-surface-border);
            font-weight: 600;
        }
        .note sub {
            font-weight: 400;
            color: var(--wa-color-text-quiet);
        }
        .note.done {
            opacity: 0.4;
        }
        .note.current {
            border-color: var(--wa-color-success-fill-loud);
            background: var(--wa-color-success-fill-quiet);
            transform: scale(1.15);
        }
        .row {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.75rem;
        }
        .quiet {
            color: var(--wa-color-text-quiet);
        }
        .result {
            font-size: 1.4em;
            font-weight: 600;
        }
    `

    @property({ attribute: false })
    run!: LessonRun

    @state()
    started = false

    willUpdate(changed: Map<string, unknown>) {
        if (changed.has("run"))
            this.started = false
    }

    disconnectedCallback() {
        super.disconnectedCallback()
        this.run?.stopDemo()
    }

    #emit(type: string, detail?: unknown) {
        this.dispatchEvent(new CustomEvent(type, { detail, bubbles: true, composed: true }))
    }

    render() {
        const { lesson } = this.run
        return html`
            <div class="row">
                <wa-button appearance="plain" @click=${() => this.#emit("close-lesson")}>← All lessons</wa-button>
                <h2>${lessons.indexOf(lesson) + 1}. ${lesson.title}</h2>
            </div>
            ${lesson.isMelody ? html`
                <wa-switch
                    size="s"
                    .checked=${notesOnKeyboard.get()}
                    @change=${(e: Event) => setNotesOnKeyboard((e.target as HTMLInputElement).checked)}
                >Show the notes on the keyboard instead of in a row</wa-switch>` : nothing}
            ${this.started ? this.#renderPlaying() : this.#renderIntro()}
        `
    }

    #renderIntro() {
        const { lesson } = this.run
        return html`
            <div class="intro">${lesson.intro.map(p => html`<p>${p}</p>`)}</div>
            <div class="row">
                <wa-button variant="brand" @click=${() => { this.run.restart(); this.started = true }}>Begin</wa-button>
                ${this.#listenButton()}
            </div>
        `
    }

    #renderPlaying() {
        const run = this.run
        const { lesson } = run
        const index = run.stepIndex.get()
        const step = run.step

        if (run.finished.get()) {
            const next = lessons[lessons.indexOf(lesson) + 1]
            const mistakes = run.mistakes.get()
            return html`
                <div class="result">Done! ${renderStars(run.stars)}</div>
                <div class="quiet">${mistakes === 0 ? "No mistakes, perfect." : `${mistakes} wrong ${mistakes === 1 ? "note" : "notes"}. Try again for more stars, or move on.`}</div>
                ${this.#showRow() ? this.#renderSequence(lesson.steps.length) : nothing}
                <div class="row">
                    ${next ? html`<wa-button variant="brand" @click=${() => this.#emit("open-lesson", { id: next.id })}>Next: ${next.title}</wa-button>` : nothing}
                    <wa-button appearance="outlined" @click=${() => run.restart()}>Try again</wa-button>
                    ${this.#listenButton()}
                </div>
            `
        }

        return html`
            <div class="prompt">
                ${run.demoPlaying.get() ? "Listen…" : html`
                    ${step?.prompt ?? `Play ${step && "note" in step.target ? NOTE_NAMES[step.target.note % 12] : ""}`}
                    ${step?.finger ? html`<span class="finger">with finger ${step.finger}</span>` : nothing}
                `}
            </div>
            ${run.hint.get() && !lesson.highlightNext ? html`<div class="quiet">Hint: the green keys on the screen.</div>` : nothing}
            ${this.#showRow() ? this.#renderSequence(index) : nothing}
            <div class="row">
                <span class="quiet">Step ${Math.min(index + 1, lesson.steps.length)} of ${lesson.steps.length} · Mistakes: ${run.mistakes.get()}</span>
                <wa-button size="s" appearance="outlined" @click=${() => run.restart()}>Restart</wa-button>
                ${this.#listenButton()}
            </div>
        `
    }

    #showRow() {
        return this.run.lesson.isMelody && !notesOnKeyboard.get()
    }

    #renderSequence(current: number) {
        return html`
            <div class="sequence">
                ${this.run.lesson.steps.map((s, i) => html`
                    <span class=${classMap({ note: true, done: i < current, current: i === current })}>
                        ${"note" in s.target ? NOTE_NAMES[s.target.note % 12] : "?"}${s.finger ? html`<sub>${s.finger}</sub>` : nothing}
                    </span>
                `)}
            </div>
        `
    }

    #listenButton() {
        const run = this.run
        if (!run.lesson.isMelody)
            return nothing
        return run.demoPlaying.get()
            ? html`<wa-button size="s" appearance="outlined" @click=${() => run.stopDemo()}>Stop</wa-button>`
            : html`<wa-button size="s" appearance="outlined" @click=${() => run.playDemo()}>Listen first</wa-button>`
    }
}
