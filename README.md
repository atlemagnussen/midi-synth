# Midi synth

Play a MIDI keyboard in the browser using Web MIDI + Web Audio.

```sh
npm install
npm start        # http://localhost:8001
```

Press **Start** (browsers only allow audio after a click). Every connected MIDI input is used, and devices plugged in later are picked up automatically.
No keyboard? Use the computer keys (`A`–`'` row = white keys, `W E T Y U O P` = black keys, `Z`/`X` = octave) or click the on-screen piano.

Works in Chrome/Edge. Firefox asks to install a site permission add-on for MIDI. Safari has no Web MIDI.

## Samples

The sampled grand piano downloads ~2.5 MB of recordings the first time it's selected. They're kept in the browser's Cache Storage, so later visits load them from disk.
Sample files are never checked in. They load from `https://tonejs.github.io/audio` by default. To self-host, copy them with the same folder layout and set the base URL in `client/.env`:

```
VITE_SAMPLE_BASE_URL=https://static.example.com/samples
```

Piano: [Salamander Grand Piano V3](https://archive.org/details/SalamanderGrandPianoV3) by Alexander Holm, CC BY 3.0.

## Layout

```
client/src/
  app.ts                      UI shell
  player.ts                   routes notes to the current instrument; sustain pedal, pitch bend, panic
  midi/                       Web MIDI access + message parsing
  audio/audioEngine.ts        AudioContext, master volume, limiter
  instruments/instrument.ts   Instrument interface; add new kinds of instruments here
  instruments/subtractiveSynth.ts   oscillator/filter/envelope synth
  instruments/sampledInstrument.ts  plays recordings, pitch-shifting the nearest recorded note
  instruments/sampleSources.ts      where samples come from (VITE_SAMPLE_BASE_URL)
  audio/sampleCache.ts        download + Cache Storage + decoded-buffer cache
  instruments/presets.ts      the instrument list shown in the UI
  lessons/lessons.ts          lesson content (plain data: steps with target notes, fingers, beats)
  lessons/lessonRun.ts        lesson engine: waits for the right note, mistakes, hints, demo playback
  lessons/progress.ts         stars per lesson, saved in localStorage
  midi/pedalButton.ts         use any keyboard button as sustain pedal (MIDI learn)
  input/computerKeyboard.ts   QWERTY fallback
  ui/                         on-screen piano, lesson list and lesson view
```
