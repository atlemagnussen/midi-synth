import { css, html, LitElement } from "lit"
import { customElement } from "lit/decorators.js"
import { SignalWatcher } from "@lit-labs/signals"
import { lessons } from "../lessons/lessons.js"
import { bestStars } from "../lessons/progress.js"
import { renderStars } from "./stars.js"

/** Emits `open-lesson` with { id } */
@customElement("lesson-list")
export class LessonList extends SignalWatcher(LitElement) {
    static styles = css`
        :host {
            display: flex;
            flex-direction: column;
            gap: 0.75rem;
        }
        .lesson {
            display: grid;
            grid-template-columns: 4.5rem 1fr auto auto;
            align-items: center;
            gap: 1rem;
            padding: 0.75rem 1rem;
            border: 1px solid var(--wa-color-surface-border);
            border-radius: var(--wa-border-radius-m, 6px);
            background: var(--wa-color-surface-default);
        }
        .level {
            color: var(--wa-color-text-quiet);
            font-size: 0.85em;
        }
        .title {
            font-weight: 600;
        }
        .summary {
            color: var(--wa-color-text-quiet);
            font-size: 0.9em;
        }
    `

    #open(id: string) {
        this.dispatchEvent(new CustomEvent("open-lesson", { detail: { id }, bubbles: true, composed: true }))
    }

    render() {
        const best = bestStars.get()
        return lessons.map(lesson => html`
            <div class="lesson">
                <span class="level">Level ${lesson.level}</span>
                <div>
                    <div class="title">${lesson.title}</div>
                    <div class="summary">${lesson.summary}</div>
                </div>
                ${renderStars(best[lesson.id] ?? 0)}
                <wa-button variant=${best[lesson.id] ? "neutral" : "brand"} @click=${() => this.#open(lesson.id)}>
                    ${best[lesson.id] ? "Practice again" : "Start"}
                </wa-button>
            </div>
        `)
    }
}
