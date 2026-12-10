import "./design/webawesome.js"
import "./ui/pianoKeyboard.js"
import { html, LitElement, css } from "lit"
import { customElement, state } from "lit/decorators.js"
import { SignalWatcher } from "@lit-labs/signals"
import { AudioEngine } from "./audio/audioEngine.js"
import { Player } from "./player.js"
import { MidiInputs, midiSupported } from "./midi/midiInputs.js"
import { ComputerKeyboard } from "./input/computerKeyboard.js"
import { instruments } from "./instruments/presets.js"
import { noteName } from "./midi/messages.js"
import type { NoteEventDetail } from "./ui/pianoKeyboard.js"

interface Session {
    engine: AudioEngine
    player: Player
    midi: MidiInputs
    keyboard: ComputerKeyboard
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

    async start() {
        const engine = new AudioEngine()
        await engine.resume()
        const player = new Player(engine, instruments.find(i => i.id === this.instrumentId)!)
        const midi = new MidiInputs(player.handleMidi)
        const keyboard = new ComputerKeyboard(player)
        keyboard.attach()
        this.session = { engine, player, midi, keyboard }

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

    render() {
        if (!this.session) {
            return html`
                <h1>Web synth</h1>
                <p>Plug in a MIDI keyboard (or not, the computer keyboard works too) and press start.</p>
                <div><wa-button variant="brand" size="l" @click=${this.start}>Start</wa-button></div>
            `
        }
        const { player, midi, keyboard, engine } = this.session
        const devices = midi.inputs.get()
        const held = player.heldNotes.get()
        const load = player.instrument.get().loadState?.get()
        const credit = instruments.find(i => i.id === this.instrumentId)?.credit

        return html`
            <h1>Web synth</h1>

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

            <div>
                <strong>MIDI inputs</strong>
                ${devices.length
                    ? html`<ul>${devices.map(d => html`<li>${d.name} ${d.manufacturer ? `(${d.manufacturer})` : ""} - ${d.state}</li>`)}</ul>`
                    : html`<div class="status">None found. Plug one in, it will show up here.</div>`}
            </div>

            <piano-keyboard
                .active=${held}
                @note-down=${(e: CustomEvent<NoteEventDetail>) => player.noteOn(e.detail.note, 0.8)}
                @note-up=${(e: CustomEvent<NoteEventDetail>) => player.noteOff(e.detail.note)}
            ></piano-keyboard>

            <div class="status">
                <span>Playing: <strong>${held.size ? [...held].sort((a, b) => a - b).map(noteName).join(" ") : "-"}</strong></span>
                <span>Sustain: <strong>${player.sustainPedal.get() ? "down" : "up"}</strong></span>
                <span>Audio latency: <strong>${engine.latencyMs} ms</strong></span>
                <span>Computer keys: <strong>A–' row</strong>, A = ${noteName(keyboard.baseNote.get())}, Z/X octave</span>
            </div>
            <div class="status monitor">Last MIDI: ${player.lastEvent.get() || "-"}</div>
            ${credit ? html`<div class="status">Sound: ${credit}</div>` : null}
        `
    }
}
