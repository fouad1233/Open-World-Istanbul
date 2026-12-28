# tools/sounds — cutting and measuring recordings

```mermaid
flowchart LR
  D["downloads: <freesound id>.mp3"] --> C[cut.py] -->|loops.py| L[follow the pitch, iron it flat,<br/>find the seam] --> P[public/sounds/*.mp3] & T[audio/samples/takes.ts]
  RC[recipes] --> PK[pack.mjs] --> P
  P & T --> G[the audio module] --> S[scene.ts in a browser<br/>drive.mjs] --> W[WAV] --> M[meter.py<br/>LUFS, spectrum, crest, swing]
  M -->|levels| G
```

| File | Job |
| --- | --- |
| `cut.py <folder> [family ...]` | the list of pieces and the cutting; writes the MP3 files and `takes.ts` |
| `loops.py` | pitch tracking, straightening, search for the best seam |
| `scene.ts`, `drive.mjs <folder> '<json>'` | render the real mixing desk and vehicle voices offline: a whole drive or one held state |
| `pack.mjs [--dry]` | draws all computed sounds of the game into `public/sounds/pack-*.mp3` and writes both `pack.ts`; run it after every change of a recipe |
| `stand.mjs <folder> <name> ['block=1&backlog=300&only=drive']`, `stand.ts`, `stand.html`, `stand-probe.ts`, `stand-tap.js` | three minutes of game in real time without a picture: real modules, pretended city; records the loudspeaker and counts |
| `stand.py <folder> <name> ... [--picture out.png]` | what the stand recorded, scene by scene: gaps, clicks, loudness, voices, late and lost sounds, time of the audio threads |
| `meter.py <files> [--from s --to s] [--picture out.png]` | integrated loudness (BS.1770), crest, highest peak between 2 and 5 kHz over the smooth spectrum, slow swing, spectrograms |

An engine that changes its speed still gives a steady loop: `straighten` follows one line of the spectrum and plays the piece at a varying rate until the line is flat.

```bash
node tools/sounds/drive.mjs /tmp/x '{"drive":{"engine":"i4"},"full":{"engine":"v8","class":"sports","hold":{"seconds":10,"speed":22,"rpm":5200,"load":1}}}'
python tools/sounds/meter.py /tmp/x/*.wav --picture /tmp/x/all.png
```

`stand` numbers: `lag` = how far the clock of the audio thread falls behind real time in ms (above the buffer of 40 ms something is missing in the sound), `late50` = started later than 50 ms, `cpu` = share of a core of all audio threads. They depend on what else the machine does: compare two versions at the same load.

Python needs numpy, scipy, pillow; ffmpeg with libmp3lame must be installed. After cutting an engine anew, measure it and correct `level` and `load` in `live/engine-specs.ts`.
