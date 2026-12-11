/** A specific key, or any key with that name (any octave) */
export type NoteTarget = { note: number } | { pitchClass: number }

export interface LessonStep {
    target: NoteTarget
    /** instruction shown instead of the default "Play E" */
    prompt?: string
    /** suggested finger, 1 = thumb .. 5 = pinky */
    finger?: number
    /** length in beats, used when the app plays the melody for you */
    beats?: number
    /** must be a different key than the one played for the previous step */
    newKey?: boolean
}

export interface Lesson {
    id: string
    level: number
    title: string
    summary: string
    /** paragraphs shown before starting */
    intro: string[]
    /** light up the next key on the on-screen piano (otherwise only as a hint after mistakes) */
    highlightNext: boolean
    /** show the whole sequence as a row of notes */
    showSequence: boolean
    /** offer "Listen first" */
    canListen: boolean
    steps: LessonStep[]
}

const C = 0
const C3 = 48, C4 = 60, D4 = 62, E4 = 64, F4 = 65, G4 = 67, C5 = 72

/** Right hand in C position: thumb on C4 */
const C_POSITION_FINGER: Record<number, number> = { [C4]: 1, [D4]: 2, [E4]: 3, [F4]: 4, [G4]: 5 }

function rightHand(notes: Array<number | [number, number]>): LessonStep[] {
    return notes.map(n => {
        const [note, beats] = Array.isArray(n) ? n : [n, 1]
        return { target: { note }, finger: C_POSITION_FINGER[note], beats }
    })
}

export const lessons: Lesson[] = [
    {
        id: "find-c",
        level: 1,
        title: "Find C",
        summary: "Find your way around the keyboard using the black keys.",
        intro: [
            "The black keys come in groups of two and three. That pattern repeats along the whole keyboard and is how pianists find their way.",
            "C is the white key just to the left of every group of two black keys.",
            "Middle C is the C nearest the middle of the keyboard. Many songs start around it.",
            "The app won't show you where the keys are. If you get stuck, it gives a hint after two wrong tries.",
        ],
        highlightNext: false,
        showSequence: false,
        canListen: false,
        steps: [
            { target: { pitchClass: C }, prompt: "Play any C" },
            { target: { pitchClass: C }, prompt: "Play a different C", newKey: true },
            { target: { pitchClass: C }, prompt: "And another C you haven't played yet", newKey: true },
            { target: { note: C4 }, prompt: "Play middle C" },
            { target: { note: C3 }, prompt: "Play the C one octave lower (the next C to the left)" },
            { target: { note: C5 }, prompt: "Play the C one octave higher (two Cs to the right of that)" },
            { target: { note: C4 }, prompt: "Back to middle C" },
        ],
    },
    {
        id: "five-finger-c",
        level: 2,
        title: "Five-finger position",
        summary: "One finger per key: the hand position most beginner songs use.",
        intro: [
            "Fingers are numbered: 1 is the thumb, 2 the index finger, up to 5 for the little finger.",
            "Put your right thumb (1) on middle C, then rest one finger on each of the next white keys: 2 on D, 3 on E, 4 on F, 5 on G.",
            "Keep your hand there the whole time, so each finger only ever plays its own key. The number on the highlighted key tells you which finger to use.",
        ],
        highlightNext: true,
        showSequence: true,
        canListen: true,
        steps: rightHand([
            C4, D4, E4, F4, G4,
            G4, F4, E4, D4, C4,
            C4, E4, G4, E4, C4,
            D4, F4, E4, D4, C4,
        ]),
    },
    {
        id: "ode-to-joy",
        level: 3,
        title: "Ode to Joy",
        summary: "Your first real melody (Beethoven), all within five fingers.",
        intro: [
            "Same hand position as last lesson: right thumb on middle C, one finger per key up to G.",
            "This is the main tune from Beethoven's 9th symphony. Press \"Listen first\" to hear how it goes.",
            "Take your time. The app waits for you, so get the notes right first and speed comes later.",
        ],
        highlightNext: true,
        showSequence: true,
        canListen: true,
        steps: rightHand([
            E4, E4, F4, G4, G4, F4, E4, D4,
            C4, C4, D4, E4, [E4, 1.5], [D4, 0.5], [D4, 2],
            E4, E4, F4, G4, G4, F4, E4, D4,
            C4, C4, D4, E4, [D4, 1.5], [C4, 0.5], [C4, 2],
        ]),
    },
]

export function targetMatches(target: NoteTarget, note: number) {
    return "note" in target ? target.note === note : note % 12 === target.pitchClass
}
