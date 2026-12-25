# kit/music — composing and playing in code

Music without end: original songs, composed and played by code, and between them real recordings (`public/music`). A station describes *how* its songs are made; this library plans, composes, plays and mixes them in a worker. Everything depends on a seed only: same seed, same programme, on every machine.

```mermaid
flowchart LR
  subgraph station[content/radio/id]
    P[program.ts<br/>styles, words, jingle] --> W[worker.ts]
    I[index.ts<br/>name, frequency]
  end
  T[theory<br/>makam, usul, names] --> C[compose<br/>form, melody, parts]
  P --> C --> S[(Score<br/>tracks of notes)]
  N[instruments<br/>strings, winds, drums...] --> E
  D[dsp<br/>filters, room, pedals] --> N & E
  S --> E[engine<br/>programme, mixer] --> W -->|1 s of stereo PCM| Y[station-player<br/>AudioContext clock] --> O[radio module]
  I --> Y
  B[(public/music<br/>bank.bin)] -->|recorded notes| N
  F[(public/music<br/>*.mp3)] -->|streamed| U[reel<br/>audio element] --> O
  Y --> U
```

| Folder | Content |
| --- | --- |
| [`theory`](theory/README.md) | makam scales in commas, chord loops, metres and usul, Turkish titles and artists |
| [`compose`](compose/README.md) | plan and form of a song, themes, answers, ornaments, bass, chords, percussion |
| [`instruments`](instruments/README.md) | 54 instruments: plucked, blown, bowed, struck, sung, electronic, percussion |
| [`dsp`](dsp/README.md) | filters, reverb, echo, amplifier, phaser, wah, compressor, limiter |
| [`engine`](engine/README.md) | endless programme, score player, worker and the audio clock |

## A new station

Copy a folder of `src/content/radio`. Four files matter:

```ts
// styles/x.ts: how one kind of song is made
export const x: SongStyle = {
  id: 'x', weight: 1,
  plan: { bpm: [90, 110], meters: { '9/8': 1 }, makams: { hicaz: 2, rast: 1 }, tonic: [52, 58], forms: ['I4 V8 C8 N4 V8 C8 S8 C8+2 O4'] },
  arrange(song) {
    const chord = (kind) => (bar) => song.loop(kind)[bar % song.loop(kind).length]!;
    const tune = composeTheme(song.dice('verse'), { meter: song.plan.meter, makam: song.plan.makam, bars: 8, chord: chord('verse'), density: 0.45, centre: 7, range: 7 });
    const ney = song.track('ney', { instrument: 'ney', gain: -3, reverb: 0.4 });
    const hand = song.track('hand', { instrument: 'percussion', gain: -5 });
    for (const s of song.plan.sections) {
      usul(song, hand, s, 'roman', HANDS.darbuka, s.energy);
      if (s.kind === 'verse') perform(song, ney, s, tune, { manner: 'wind' });
    }
    return song.finish();
  },
};
```

- Form letters: `I`ntro `V`erse `P`re-chorus `C`horus i`N`terlude `S`olo `B`ridge brea`K` `O`utro, then the number of bars; `+2` lifts the key from there on.
- Melodies are written in scale degrees (0 = tonic, 7 = octave). `tempered: true` when they meet keyboards or guitars in a chord song; without it the soloist plays the real makam intervals.
- All instruments are equally loud at `gain: 0`. Lead about -2, bass -4, drums -5, chords -10 to -13. Keep the lead above the chords: `centre` of chords 57..62, lead an octave higher.
- `master.air`, `master.body` and `gain` bring a station to about -15 LUFS with a peak below -1 dB.

## Recordings

`records` in a station's `program.ts` (written by `tools/music/build.py`) take `share` of all songs. The worker plans them like any other song and sends silence; `engine/reel.ts` streams the file and keeps it on the programme clock. A file that fails is replaced by a composed song. Piano, nylon guitar, upright bass, vibraphone, clarinet, violin, `strings` and `stringPad` play recorded notes from `bank.bin`; without the file the computed versions play.

## Measuring instead of listening

`station.test.ts` in every station renders music and checks level, scale and form. For a picture, render with `StationRenderer` in Node (no browser needed) and draw a spectrogram.
