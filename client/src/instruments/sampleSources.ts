/**
 * Where sample files are downloaded from. To self-host, copy the files keeping the same
 * folder layout and set VITE_SAMPLE_BASE_URL in client/.env (not checked in), e.g.
 *   VITE_SAMPLE_BASE_URL=https://static.example.com/samples
 */
export const SAMPLE_BASE_URL: string = import.meta.env.VITE_SAMPLE_BASE_URL ?? "https://tonejs.github.io/audio"

const SHARP_NAMES = ["C", "Cs", "D", "Ds", "E", "F", "Fs", "G", "Gs", "A", "As", "B"]

/** "Ds4" style names used by the Salamander files */
function fileNoteName(note: number) {
    return `${SHARP_NAMES[note % 12]}${Math.floor(note / 12) - 1}`
}

/**
 * Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0.
 * Recorded every minor third from A0 (21) to C8 (108): 30 files, about 2.5 MB.
 */
export function salamanderPiano(): Map<number, string> {
    const samples = new Map<number, string>()
    for (let note = 21; note <= 108; note += 3)
        samples.set(note, `${SAMPLE_BASE_URL}/salamander/${fileNoteName(note)}.mp3`)
    return samples
}
