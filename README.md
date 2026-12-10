# Midi synth

Play a MIDI keyboard in the browser using Web MIDI + Web Audio.

```sh
npm install
npm start        # http://localhost:8001
```

Press **Start** (browsers only allow audio after a click). Every connected MIDI input is used, and devices plugged in later are picked up automatically.
No keyboard? Use the computer keys (`A`–`'` row = white keys, `W E T Y U O P` = black keys, `Z`/`X` = octave) or click the on-screen piano.

Works in Chrome/Edge. Firefox asks to install a site permission add-on for MIDI. Safari has no Web MIDI.

## Layout

```
client/src/
  app.ts                      UI shell
  player.ts                   routes notes to the current instrument; sustain pedal, pitch bend, panic
  midi/                       Web MIDI access + message parsing
  audio/audioEngine.ts        AudioContext, master volume, limiter
  instruments/instrument.ts   Instrument interface; add new kinds of instruments here
  instruments/subtractiveSynth.ts   oscillator/filter/envelope synth
  instruments/presets.ts      the instrument list shown in the UI
  input/computerKeyboard.ts   QWERTY fallback
  ui/pianoKeyboard.ts         on-screen piano
```
