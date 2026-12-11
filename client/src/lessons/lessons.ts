import { NOTE_NAMES } from "../midi/messages.js"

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
    /** must be a different key than the ones played earlier in the lesson */
    newKey?: boolean
}

export type LessonCategory = "basics" | "songs"

export interface Lesson {
    id: string
    category: LessonCategory
    title: string
    summary: string
    /** paragraphs shown before starting */
    intro: string[]
    /** light up the next key on the on-screen piano (otherwise only as a hint after mistakes) */
    highlightNext: boolean
    /** the lesson is a fixed sequence of notes that can be shown and played back */
    isMelody: boolean
    steps: LessonStep[]
}

const C = 0
const C3 = 48, C4 = 60, C5 = 72

/** Right hand in C position: thumb on middle C, one finger per white key up to G */
const C_POSITION: Record<string, number> = { C4: 1, D4: 2, E4: 3, F4: 4, G4: 5 }

const C_POSITION_INTRO = "Right hand in C position: thumb (1) on middle C, then one finger per white key: 2 on D, 3 on E, 4 on F, 5 on G."

/**
 * Write melodies as text: note name, optional octave (default 4), optional :beats (default 1).
 * "E D C:2 | G3 C5:0.5" — bar lines are ignored, they're just for reading.
 */
function melody(text: string, fingers: Record<string, number> = C_POSITION): LessonStep[] {
    return text.split(/\s+/).filter(t => t && t !== "|").map(token => {
        const match = /^([A-G]#?)(\d)?(?::([\d.]+))?$/.exec(token)
        if (!match)
            throw new Error(`Bad note "${token}" in melody`)
        const [, name, octave = "4", beats = "1"] = match
        const note = (Number(octave) + 1) * 12 + NOTE_NAMES.indexOf(name)
        return { target: { note }, finger: fingers[`${name}${octave}`], beats: Number(beats) }
    })
}

function song(id: string, title: string, summary: string, intro: string[], notes: string, fingers?: Record<string, number>): Lesson {
    return {
        id,
        category: "songs",
        title,
        summary,
        intro: [...intro, "Press \"Listen first\" to hear how it goes. The app waits for you, so get the notes right first; speed comes later."],
        highlightNext: true,
        isMelody: true,
        steps: melody(notes, fingers),
    }
}

export const lessons: Lesson[] = [
    {
        id: "find-c",
        category: "basics",
        title: "Find C",
        summary: "Find your way around the keyboard using the black keys.",
        intro: [
            "The black keys come in groups of two and three. That pattern repeats along the whole keyboard and is how pianists find their way.",
            "C is the white key just to the left of every group of two black keys.",
            "Middle C is the C nearest the middle of the keyboard. Many songs start around it.",
            "The app won't show you where the keys are. If you get stuck, it gives a hint after two wrong tries.",
        ],
        highlightNext: false,
        isMelody: false,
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
        category: "basics",
        title: "Five-finger position",
        summary: "One finger per key: the hand position most beginner songs use.",
        intro: [
            "Fingers are numbered: 1 is the thumb, 2 the index finger, up to 5 for the little finger.",
            C_POSITION_INTRO,
            "Keep your hand there the whole time, so each finger only ever plays its own key. The number on the highlighted key tells you which finger to use.",
        ],
        highlightNext: true,
        isMelody: true,
        steps: melody("C D E F G | G F E D C | C E G E C | D F E D C"),
    },

    song("hot-cross-buns", "Hot Cross Buns",
        "Three notes, the easiest song there is.",
        [C_POSITION_INTRO, "This one only uses fingers 1, 2 and 3."],
        "E D C:2 | E D C:2 | C:0.5 C:0.5 C:0.5 C:0.5 D:0.5 D:0.5 D:0.5 D:0.5 | E D C:2"),

    song("mary-lamb", "Mary Had a Little Lamb",
        "Repeated notes and a small jump up to G.",
        [C_POSITION_INTRO, "Watch for the repeated notes: lift your finger a little between them so the key comes back up."],
        "E D C D | E E E:2 | D D D:2 | E G G:2 | E D C D | E E E E | D D E D | C:4"),

    song("au-clair", "Au clair de la lune",
        "A French folk song that steps gently up and down.",
        [C_POSITION_INTRO, "The tune is played twice. The second time is exactly the same."],
        "C C C D | E:2 D:2 | C E D D | C:4 | C C C D | E:2 D:2 | C E D D | C:4"),

    song("ode-to-joy", "Ode to Joy",
        "Beethoven's famous melody, all within five fingers.",
        [C_POSITION_INTRO, "This is the main tune from Beethoven's 9th symphony."],
        "E E F G | G F E D | C C D E | E:1.5 D:0.5 D:2 | E E F G | G F E D | C C D E | D:1.5 C:0.5 C:2"),

    song("lightly-row", "Lightly Row",
        "A folk tune with jumps between E and C.",
        [C_POSITION_INTRO, "This one skips over keys: G to E, F to D. Your fingers stay in place, only different ones play."],
        "G:0.5 E:0.5 E | F:0.5 D:0.5 D | C:0.5 D:0.5 E:0.5 F:0.5 | G:0.5 G:0.5 G | G:0.5 E:0.5 E | F:0.5 D:0.5 D | C:0.5 E:0.5 G:0.5 G:0.5 | C:2"),

    song("jingle-bells", "Jingle Bells",
        "The chorus, with lots of repeated E's.",
        [C_POSITION_INTRO, "Lots of repeated notes here: the same finger plays E many times in a row."],
        "E E E:2 | E E E:2 | E G C D | E:4 | F F F F | F E E E:0.5 E:0.5 | E D D E | D:2 G:2 | " +
        "E E E:2 | E E E:2 | E G C D | E:4 | F F F F | F E E E:0.5 E:0.5 | G G F D | C:4"),

    song("saints", "When the Saints Go Marching In",
        "A marching tune with long held notes.",
        [C_POSITION_INTRO, "Some notes are long. With \"Listen first\" you'll hear where to wait."],
        "C E F G:4 | C E F G:4 | C E F G:2 E:2 | C:2 E:2 D:4 | E E D C:3 | C E G:2 G F:3 | E F G:2 E:2 | C:2 D:2 C:4"),

    song("twinkle", "Twinkle Twinkle Little Star",
        "Your first stretch: the little finger reaches one key past G.",
        [C_POSITION_INTRO, "New: this song goes up to A, one white key past G. Reach for it with your little finger (5), then come back to G."],
        "C C G G | A A G:2 | F F E E | D D C:2 | G G F F | E E D:2 | G G F F | E E D:2 | C C G G | A A G:2 | F F E E | D D C:2",
        { ...C_POSITION, A4: 5 }),
]

export function targetMatches(target: NoteTarget, note: number) {
    return "note" in target ? target.note === note : note % 12 === target.pitchClass
}
