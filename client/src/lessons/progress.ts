import { signal } from "@lit-labs/signals"

const STORAGE_KEY = "midi-synth.lessonProgress"

/** Best result per lesson id, in stars (1-3), saved in the browser */
export const bestStars = signal<Readonly<Record<string, number>>>(load())

export function recordResult(lessonId: string, stars: number) {
    const current = bestStars.get()
    if ((current[lessonId] ?? 0) >= stars)
        return
    const next = { ...current, [lessonId]: stars }
    bestStars.set(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
}

function load(): Record<string, number> {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}")
    } catch {
        return {}
    }
}

export function starsFor(steps: number, mistakes: number) {
    if (mistakes === 0)
        return 3
    if (mistakes <= Math.max(1, Math.round(steps * 0.1)))
        return 2
    return 1
}
