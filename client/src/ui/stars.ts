import { html } from "lit"

export function renderStars(stars: number, max = 3) {
    const filled = "★".repeat(stars)
    const empty = "☆".repeat(max - stars)
    return html`<span
        title="${stars} of ${max} stars"
        style="font-size: 1.3em; letter-spacing: 0.1em; color: var(--wa-color-warning-fill-loud, #f59e0b)"
    >${filled}<span style="opacity: 0.4">${empty}</span></span>`
}
