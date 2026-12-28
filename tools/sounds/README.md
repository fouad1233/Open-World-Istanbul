# tools/sounds — cutting and measuring recordings

```mermaid
flowchart LR
  D["downloads: <freesound id>.mp3"] --> C[cut.py] -->|loops.py| L[follow the pitch, iron it flat,<br/>find the seam] --> P[public/sounds/*.mp3] & T[audio/samples/takes.ts]
  RC[recipes] --> PK[pack.mjs] --> P
  RE[recordings/<br/>steps, city, animals, weapons ...] -->|--real| PK
  RE --> CR[credits.mjs<br/>who made them]
  P & T --> G[the audio module] --> S[scene.ts in a browser<br/>drive.mjs] --> W[WAV] --> M[meter.py<br/>LUFS, spectrum, crest, swing]
  M -->|levels| G
```

| File | Job |
| --- | --- |
| `cut.py <folder> [family ...]` | the list of pieces and the cutting; writes the MP3 files and `takes.ts` |
| `loops.py` | pitch tracking, straightening, search for the best seam |
| `scene.ts`, `drive.mjs <folder> '<json>'` | render the real mixing desk and vehicle voices offline: a whole drive or one held state |
| `pack.mjs [--real <folder>] [--dry]` | draws all computed sounds of the game into `public/sounds/pack-*.mp3` and writes both `pack.ts`; run it after every change of a recipe. `--real`: see below |
| [`recordings`](recordings/README.md) | where the recordings of the city come from and how they are cut |
| `credits.mjs <folder>` | writes the names of their authors into `docs/LICENSES.md` and `public/sounds/README.md` |
| `stand.mjs <folder> <name> ['block=1&backlog=300&only=drive']`, `stand.ts`, `stand-line.mjs`, `stand.html`, `stand-probe.ts`, `stand-tap.js` | three minutes of game in real time without a picture: real modules, pretended city; records the loudspeaker and counts. All switches are listed at the top of `stand.ts`: a hanging game, a slow line, a phone, a meter on every bus |
| `stems.mjs <folder> '<json: { name: query }>'`, `stems.ts` | takes a scene of the stand apart, faster than real time and always the same: music, own engine, own tyres and wind, everything else, each through a desk of its own; together they are the mix |
| `stems.py <folder> <name> ... [--from s --to s] [--gear] [--mp3 <folder> <words>]` | loudness of every stem, level per octave, how much of the music is covered; writes the stems as MP3 |
| `city.py <folder> <name> ...`, `--clips <files>`, `--files <folder>` | how calm a place sounds: hiss while nothing happens, rumble, sharpness, what rises above the bed; for scenes taken apart with `foot=1`, finished clips or single recordings |
| `stand.py <folder> <name> ... [--picture out.png]` | what the stand recorded, scene by scene: gaps, clicks, loudness, voices, late and lost sounds, time of the audio threads |
| `meter.py <files> [--from s --to s] [--picture out.png]` | integrated loudness (BS.1770), crest, highest peak between 2 and 5 kHz over the smooth spectrum, slow swing, spectrograms |

An engine that changes its speed still gives a steady loop: `straighten` follows one line of the spectrum and plays the piece at a varying rate until the line is flat.

```bash
node tools/sounds/drive.mjs /tmp/x '{"drive":{"engine":"i4"},"full":{"engine":"v8","class":"sports","hold":{"seconds":10,"speed":22,"rpm":5200,"load":1}}}'
python tools/sounds/meter.py /tmp/x/*.wav --picture /tmp/x/all.png
```

## A recording instead of a computed sound

`node tools/sounds/pack.mjs --real <folder>`: every file `<id>-<n>.wav` in the folder becomes take `n` of the sound `<id>` and the computed sound of that id is left out. The game needs no other change: number and length of the takes are read from `pack.ts`.
Whether it is a loop and how loud it is still comes from the recipe of that id, so a new id needs a recipe (without `draw`) and an entry in the contract first.
`sources.json` in the folder may say more per file: `level` (a take stays as much louder or softer than its family) and `encode` (`{ rate, kbps }`; another quality than usual gives a file of its own, such as `real-wide-32k56.mp3`). The folder must hold all recordings at once; without `--real` those of the last time stay.

## Reading the stand

The browser counts breaks: moments in which the loudspeaker had nothing to play. `the machine waited n s for memory`: such a pause stops every program, repeat the run. Other numbers: `lag` = how far the clock of the audio thread falls behind real time in ms (above the buffer of 40 ms something is missing in the sound), `late50` = started later than 50 ms, `cpu` = share of a core of all audio threads. They depend on what else the machine does: compare two versions at the same load.

Python needs numpy, scipy, pillow; ffmpeg with libmp3lame must be installed. After cutting an engine anew, measure it and correct `level` and `load` in `live/engine-specs.ts`.
