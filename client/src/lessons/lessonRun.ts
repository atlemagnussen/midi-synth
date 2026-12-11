import { signal } from "@lit-labs/signals"
import type { Player } from "../player.js"
import { targetMatches, type Lesson, type LessonStep } from "./lessons.js"
import { recordResult, starsFor } from "./progress.js"

const HINT_AFTER_MISSES = 2
const WRONG_FLASH_MS = 400
const DEMO_BPM = 100

/**
 * One attempt at a lesson: waits for the right note, counts mistakes,
 * and can play the melody as a demo.
 */
export class LessonRun {
    readonly lesson: Lesson
    readonly stepIndex = signal(0)
    readonly mistakes = signal(0)
    /** recently pressed wrong keys, shown red for a moment */
    readonly wrong = signal<ReadonlySet<number>>(new Set())
    readonly hint = signal(false)
    readonly finished = signal(false)
    readonly demoPlaying = signal(false)

    #player: Player
    #missesThisStep = 0
    #played: number[] = []
    #demoTimers: number[] = []
    #demoSounding = new Set<number>()

    constructor(lesson: Lesson, player: Player) {
        this.lesson = lesson
        this.#player = player
    }

    get step(): LessonStep | undefined {
        return this.lesson.steps[this.stepIndex.get()]
    }

    get stars() {
        return starsFor(this.lesson.steps.length, this.mistakes.get())
    }

    handleNote(note: number) {
        const step = this.step
        if (!step || this.finished.get() || this.demoPlaying.get())
            return

        const repeat = step.newKey && this.#played.includes(note)
        if (targetMatches(step.target, note) && !repeat) {
            this.#played.push(note)
            this.#missesThisStep = 0
            this.hint.set(false)
            const next = this.stepIndex.get() + 1
            this.stepIndex.set(next)
            if (next >= this.lesson.steps.length) {
                this.finished.set(true)
                recordResult(this.lesson.id, this.stars)
            }
            return
        }

        this.mistakes.set(this.mistakes.get() + 1)
        this.#missesThisStep++
        if (this.#missesThisStep >= HINT_AFTER_MISSES)
            this.hint.set(true)
        this.#flashWrong(note)
    }

    /** Keys to light up on the on-screen piano, with an optional label (finger number) */
    highlights(): Map<number, string> {
        const result = new Map<number, string>()
        const step = this.step
        if (!step || this.finished.get() || this.demoPlaying.get())
            return result
        if (!this.lesson.highlightNext && !this.hint.get())
            return result
        const label = step.finger ? String(step.finger) : ""
        if ("note" in step.target) {
            result.set(step.target.note, label)
        } else {
            for (let n = 21; n <= 108; n++)
                if (n % 12 === step.target.pitchClass)
                    result.set(n, label)
        }
        return result
    }

    restart() {
        this.stopDemo()
        this.stepIndex.set(0)
        this.mistakes.set(0)
        this.hint.set(false)
        this.finished.set(false)
        this.#missesThisStep = 0
        this.#played = []
    }

    /** Plays the lesson's notes through the current instrument */
    playDemo() {
        this.stopDemo()
        const beatMs = 60_000 / DEMO_BPM
        let t = 300
        this.demoPlaying.set(true)
        for (const step of this.lesson.steps) {
            if (!("note" in step.target))
                continue
            const note = step.target.note
            const duration = (step.beats ?? 1) * beatMs
            this.#schedule(t, () => { this.#demoSounding.add(note); this.#player.noteOn(note, 0.7) })
            this.#schedule(t + duration * 0.85, () => { this.#demoSounding.delete(note); this.#player.noteOff(note) })
            t += duration
        }
        this.#schedule(t, () => this.demoPlaying.set(false))
    }

    stopDemo() {
        for (const timer of this.#demoTimers)
            clearTimeout(timer)
        this.#demoTimers = []
        for (const note of this.#demoSounding)
            this.#player.noteOff(note)
        this.#demoSounding.clear()
        this.demoPlaying.set(false)
    }

    #schedule(ms: number, fn: () => void) {
        this.#demoTimers.push(window.setTimeout(fn, ms))
    }

    #flashWrong(note: number) {
        this.wrong.set(new Set([...this.wrong.get(), note]))
        setTimeout(() => {
            const next = new Set(this.wrong.get())
            next.delete(note)
            this.wrong.set(next)
        }, WRONG_FLASH_MS)
    }
}
