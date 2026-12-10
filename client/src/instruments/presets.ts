import type { InstrumentDefinition } from "./instrument.js"
import { SubtractiveSynth, type SynthPatch } from "./subtractiveSynth.js"
import { SampledInstrument } from "./sampledInstrument.js"
import { salamanderPiano } from "./sampleSources.js"

function synth(id: string, name: string, patch: SynthPatch): InstrumentDefinition {
    return { id, name, create: (ctx, out) => new SubtractiveSynth(ctx, out, patch) }
}

export const instruments: InstrumentDefinition[] = [
    {
        id: "grand-piano",
        name: "Grand piano (sampled)",
        credit: "Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0",
        create: (ctx, out) => new SampledInstrument(ctx, out, {
            samples: salamanderPiano(),
            release: 0.35,
            gain: 1.4,
            velocitySensitivity: 0.85,
            brightness: { min: 1200, max: 18000 },
        }),
    },
    synth("sine", "Sine", {
        oscillators: [{ type: "sine" }],
        envelope: { attack: 0.005, decay: 0.2, sustain: 0.8, release: 0.3 },
        gain: 0.35,
    }),
    synth("epiano", "Electric piano", {
        oscillators: [
            { type: "sine" },
            { type: "sine", ratio: 2, gain: 0.25 },
            { type: "triangle", ratio: 4, gain: 0.04 },
        ],
        envelope: { attack: 0.003, decay: 2.5, sustain: 0, release: 0.35 },
        gain: 0.35,
    }),
    synth("organ", "Organ", {
        oscillators: [
            { type: "sine", ratio: 0.5, gain: 0.6 },
            { type: "sine", ratio: 1 },
            { type: "sine", ratio: 2, gain: 0.6 },
            { type: "sine", ratio: 3, gain: 0.3 },
            { type: "sine", ratio: 4, gain: 0.2 },
        ],
        envelope: { attack: 0.008, decay: 0.01, sustain: 1, release: 0.06 },
        gain: 0.12,
        velocitySensitivity: 0,
    }),
    synth("pad", "Warm pad", {
        oscillators: [
            { type: "sawtooth", detune: -8 },
            { type: "sawtooth", detune: 8 },
            { type: "sawtooth", ratio: 0.5, gain: 0.5 },
        ],
        filter: { cutoff: 900, q: 1, envAmount: 600 },
        envelope: { attack: 0.5, decay: 1, sustain: 0.8, release: 1.5 },
        gain: 0.15,
        velocitySensitivity: 0.4,
    }),
    synth("lead", "Square lead", {
        oscillators: [
            { type: "square" },
            { type: "square", detune: 6, gain: 0.6 },
        ],
        filter: { cutoff: 1800, q: 4, envAmount: 3000 },
        envelope: { attack: 0.005, decay: 0.3, sustain: 0.7, release: 0.15 },
        gain: 0.12,
    }),
    synth("bass", "Synth bass", {
        oscillators: [
            { type: "sawtooth" },
            { type: "square", ratio: 0.5, gain: 0.7 },
        ],
        filter: { cutoff: 300, q: 6, envAmount: 2500 },
        envelope: { attack: 0.003, decay: 0.25, sustain: 0.5, release: 0.1 },
        gain: 0.2,
    }),
]
