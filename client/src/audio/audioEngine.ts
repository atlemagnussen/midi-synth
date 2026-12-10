/** Owns the AudioContext and the master chain: instruments -> master gain -> limiter -> speakers. */
export class AudioEngine {
    readonly context: AudioContext
    /** Instruments connect their voices here */
    readonly input: GainNode

    constructor() {
        this.context = new AudioContext({ latencyHint: "interactive" })
        this.input = new GainNode(this.context, { gain: 0.7 })
        // Keeps big chords from clipping
        const limiter = new DynamicsCompressorNode(this.context, {
            threshold: -10,
            knee: 6,
            ratio: 12,
            attack: 0.003,
            release: 0.2,
        })
        this.input.connect(limiter).connect(this.context.destination)
    }

    /** Must be called from a user gesture (click/key) or the browser keeps audio suspended */
    resume() {
        return this.context.resume()
    }

    setVolume(volume: number) {
        this.input.gain.setTargetAtTime(volume, this.context.currentTime, 0.02)
    }

    /** Output latency in ms as reported by the browser, for display */
    get latencyMs() {
        const ctx = this.context
        return Math.round(((ctx.baseLatency ?? 0) + (ctx.outputLatency ?? 0)) * 1000)
    }
}
