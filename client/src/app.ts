import "./design/webawesome.js"
import "./ui/pianoKeyboard.js"
import "./ui/lessonList.js"
import "./ui/lessonView.js"
import { html, LitElement, css } from "lit"
import { customElement, state } from "lit/decorators.js"
import { SignalWatcher } from "@lit-labs/signals"
import { AudioEngine } from "./audio/audioEngine.js"
import { Player } from "./player.js"
import { MidiInputs, midiSupported } from "./midi/midiInputs.js"
import { ComputerKeyboard } from "./input/computerKeyboard.js"
import { instruments } from "./instruments/presets.js"
import { noteName } from "./midi/messages.js"
import { describeBinding, PedalButton, type PedalMode } from "./midi/pedalButton.js"
import type { NoteEventDetail } from "./ui/pianoKeyboard.js"
import { lessons } from "./lessons/lessons.js"
import { LessonRun } from "./lessons/lessonRun.js"
import { notesOnKeyboard } from "./lessons/settings.js"

type Mode = "play" | "learn"

interface Session {
    engine: AudioEngine
    player: Player
    midi: MidiInputs
    keyboard: ComputerKeyboard
    pedal: PedalButton
}

@customElement("app-shell")
export class AppShell extends SignalWatcher(LitElement) {
    static styles = css`
        :host {
            display: flex;
            flex-direction: column;
            gap: 1.5rem;
            padding: 1.5rem;
            box-sizing: border-box;
            max-width: 1400px;
            margin: 0 auto;
        }
        h1 {
            margin: 0;
        }
        header {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 1rem 2rem;
        }
        nav {
            display: flex;
            gap: 0.5rem;
        }
        .controls {
            display: flex;
            flex-wrap: wrap;
            align-items: end;
            gap: 1.5rem;
        }
        .controls wa-select {
            min-width: 14rem;
        }
        .controls wa-slider {
            width: 12rem;
        }
        .status {
            display: flex;
            flex-wrap: wrap;
            gap: 0.5rem 2rem;
            font-size: 0.9em;
            color: var(--wa-color-text-quiet);
        }
        .status strong {
            color: var(--wa-color-text-normal);
            font-weight: 600;
        }
        .monitor {
            font-family: var(--wa-font-family-code, monospace);
        }
        .loading {
            display: flex;
            align-items: center;
            gap: 1rem;
        }
        .loading wa-progress-bar {
            width: 16rem;
        }
        .pedal {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 0.75rem 1rem;
            margin-top: 0.5rem;
        }
        .pedal wa-select {
            width: 14rem;
        }
        .pedal .pedal-toggle {
            min-width: 9rem;
        }
        ul {
            margin: 0;
            padding-left: 1.2rem;
        }
    `

    @state()
    session?: Session

    @state()
    midiError?: string

    @state()
    instrumentId = instruments[0].id

    @state()
    mode: Mode = "play"

    @state()
    lessonRun?: LessonRun

    async start() {
        const engine = new AudioEngine()
        await engine.resume()
        const player = new Player(engine, instruments.find(i => i.id === this.instrumentId)!)
        const pedal = new PedalButton(down => player.setSustain(down), () => player.sustainPedal.get())
        // The assigned pedal button gets first look, everything else goes to the player
        const midi = new MidiInputs(e => pedal.handle(e) || player.handleMidi(e))
        const keyboard = new ComputerKeyboard(player)
        keyboard.attach()
        player.onNoteOn(note => {
            if (this.mode === "learn")
                this.lessonRun?.handleNote(note)
        })
        this.session = { engine, player, midi, keyboard, pedal }

        if (!midiSupported) {
            this.midiError = "This browser has no Web MIDI support. Try Chrome, Edge or Firefox."
            return
        }
        try {
            await midi.connect()
        } catch (err) {
            this.midiError = `MIDI access was refused: ${err instanceof Error ? err.message : err}`
        }
    }

    selectInstrument(e: Event) {
        const id = (e.target as HTMLSelectElement).value
        const def = instruments.find(i => i.id === id)
        if (!def)
            return
        this.instrumentId = id
        this.session?.player.setInstrument(def)
    }

    setVolume(e: Event) {
        const value = (e.target as HTMLInputElement & { value: number }).value
        this.session?.engine.setVolume(Number(value))
    }

    setMode(mode: Mode) {
        if (mode !== "learn")
            this.lessonRun?.stopDemo()
        this.mode = mode
    }

    openLesson(id: string) {
        const lesson = lessons.find(l => l.id === id)
        if (!lesson || !this.session)
            return
        this.lessonRun?.stopDemo()
        this.lessonRun = new LessonRun(lesson, this.session.player)
    }

    closeLesson() {
        this.lessonRun?.stopDemo()
        this.lessonRun = undefined
    }

    renderPedal(player: Player, pedal: PedalButton) {
        const down = player.sustainPedal.get()
        const binding = pedal.binding.get()
        return html`
            <div class="pedal">
                <wa-button
                    class="pedal-toggle"
                    variant=${down ? "brand" : "neutral"}
                    appearance=${down ? "accent" : "outlined"}
                    @click=${() => player.setSustain(!down)}
                >Pedal ${down ? "down" : "up"}</wa-button>

                ${pedal.learning.get()
                    ? html`
                        <span><strong>Press a button on your MIDI keyboard…</strong></span>
                        <wa-button appearance="outlined" @click=${() => pedal.cancelLearn()}>Cancel</wa-button>`
                    : html`
                        <wa-button appearance="outlined" @click=${() => pedal.learn()}>
                            ${binding ? "Assign another button" : "Assign keyboard button"}
                        </wa-button>`}

                ${binding && !pedal.learning.get() ? html`
                    <span class="status">Button: ${describeBinding(binding)}</span>
                    <wa-select
                        size="s"
                        .value=${pedal.mode.get()}
                        @change=${(e: Event) => pedal.setMode((e.target as HTMLSelectElement).value as PedalMode)}
                    >
                        <wa-option value="latch">Press on, press off</wa-option>
                        <wa-option value="hold">Down while held</wa-option>
                    </wa-select>
                    <wa-button appearance="plain" @click=${() => pedal.clear()}>Remove</wa-button>
                ` : null}
            </div>
        `
    }

    #navButton(mode: Mode, label: string) {
        const active = this.mode === mode
        return html`<wa-button
            variant=${active ? "brand" : "neutral"}
            appearance=${active ? "accent" : "outlined"}
            @click=${() => this.setMode(mode)}
        >${label}</wa-button>`
    }

    render() {
        if (!this.session) {
            return html`
                <h1>Web synth</h1>
                <p>Plug in a MIDI keyboard (or not, the computer keyboard works too) and press start.</p>
                <div><wa-button variant="brand" size="l" @click=${this.start}>Start</wa-button></div>
            `
        }
        const { player, midi, keyboard, engine, pedal } = this.session
        const devices = midi.inputs.get()
        const held = player.heldNotes.get()
        const load = player.instrument.get().loadState?.get()
        const credit = instruments.find(i => i.id === this.instrumentId)?.credit

        const run = this.mode === "learn" ? this.lessonRun : undefined

        return html`
            <header>
                <h1>Web synth</h1>
                <nav>
                    ${this.#navButton("play", "Free play")}
                    ${this.#navButton("learn", "Lessons")}
                </nav>
            </header>

            ${this.midiError ? html`<wa-callout variant="warning">${this.midiError}</wa-callout>` : null}

            <div class="controls">
                <wa-select label="Instrument" .value=${this.instrumentId} @change=${this.selectInstrument}>
                    ${instruments.map(i => html`<wa-option value=${i.id}>${i.name}</wa-option>`)}
                </wa-select>
                <wa-slider label="Volume" min="0" max="1" step="0.01" value="0.7" @input=${this.setVolume}></wa-slider>
                <wa-button variant="danger" appearance="outlined" @click=${() => player.panic()}>All notes off</wa-button>
            </div>

            ${load?.error
                ? html`<wa-callout variant="danger">Some samples failed to load (${load.total - load.loaded} of ${load.total}): ${load.error}</wa-callout>`
                : load && load.loaded < load.total
                ? html`<div class="loading">
                        <wa-progress-bar value=${(load.loaded / load.total) * 100}></wa-progress-bar>
                        <span class="status">Loading samples ${load.loaded}/${load.total}</span>
                    </div>`
                : null}

            ${this.mode === "learn"
                ? (this.lessonRun
                    ? html`<lesson-view
                        .run=${this.lessonRun}
                        @open-lesson=${(e: CustomEvent<{ id: string }>) => this.openLesson(e.detail.id)}
                        @close-lesson=${this.closeLesson}
                    ></lesson-view>`
                    : html`<lesson-list @open-lesson=${(e: CustomEvent<{ id: string }>) => this.openLesson(e.detail.id)}></lesson-list>`)
                : html`
                    <div>
                        <strong>Sustain pedal</strong>
                        ${this.renderPedal(player, pedal)}
                    </div>

                    <div>
                        <strong>MIDI inputs</strong>
                        ${devices.length
                            ? html`<ul>${devices.map(d => html`<li>${d.name} ${d.manufacturer ? `(${d.manufacturer})` : ""} - ${d.state}</li>`)}</ul>`
                            : html`<div class="status">None found. Plug one in, it will show up here.</div>`}
                    </div>
                `}

            <piano-keyboard
                .active=${held}
                .highlights=${run?.highlights(notesOnKeyboard.get()) ?? new Map()}
                .wrong=${run?.wrong.get() ?? new Set()}
                @note-down=${(e: CustomEvent<NoteEventDetail>) => player.noteOn(e.detail.note, 0.8)}
                @note-up=${(e: CustomEvent<NoteEventDetail>) => player.noteOff(e.detail.note)}
            ></piano-keyboard>

            <div class="status">
                <span>Playing: <strong>${held.size ? [...held].sort((a, b) => a - b).map(noteName).join(" ") : "-"}</strong></span>
                <span>Audio latency: <strong>${engine.latencyMs} ms</strong></span>
                <span>Computer keys: <strong>A–' row</strong>, A = ${noteName(keyboard.baseNote.get())}, Z/X octave</span>
            </div>
            ${this.mode === "play" ? html`<div class="status monitor">Last MIDI: ${midi.lastMessage.get() || "-"}</div>` : null}
            ${credit ? html`<div class="status">Sound: ${credit}</div>` : null}
        `
    }
}
