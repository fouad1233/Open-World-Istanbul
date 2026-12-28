# tools/sounds/recordings — the recordings of the city

What the game plays of steps, streets, sea, animals, weather, crashes, weapons and homes, cut out of 220 recordings of other people.

```mermaid
flowchart LR
  O[origins.json<br/>address, author, licence] --> F[fetch.py] --> S["work/src"]
  S --> L["life.py, city.py, action.py<br/>what is cut from where"]
  C[cuts.py<br/>words for cutting] --> L
  H[shape.py<br/>noise, events, seams, layers] --> C
  M[measure.py<br/>loudness, pictures] --> H
  L --> B[build.py] --> R["work/ready + sources.json"] --> SO[soften.py<br/>less hiss, rounder edges] --> P[pack.mjs --real]
  R --> N[credits.mjs]
  B --> A["work/aside<br/>waits for a decision"] & T["work/sheet.png"]
```

```bash
python fetch.py /tmp/rec            # once, 1 GB, slowly
python build.py /tmp/rec            # everything; or only what changed: python build.py /tmp/rec weapon home
python soften.py /tmp/rec/ready /tmp/rec/soft   # prints the noise floor of every bed; `gurgle` above 2 = too much
node tools/sounds/pack.mjs --real /tmp/rec/soft
node tools/sounds/credits.mjs /tmp/rec/ready
```

Python needs numpy, scipy, pillow, soundfile, requests; ffmpeg must be installed.

| Word | Cuts |
| --- | --- |
| `E(id, n, ...)` | the `n` cleanest and most alike single events of a recording: steps, barks, blows. `lead` = the strongest moment comes that soon |
| `C(id, at, to, ...)` | one piece by hand; it begins where the sound begins |
| `M(seconds, (piece, at, dB), ...)` | layers |
| `bed`, `bed2` | an endless bed out of one place; out of a mono recording with another stretch for each ear |
| `cycle` | a loop of whole periods: beeps, alarm, indicator |
| `add(id, takes, ...)` | hands them over, as loud as the recipe of that id in the game says |

- **A recording may come in only if its author states CC0, public domain or CC BY.** Read the licence of the single file, put it into `origins.json`, never guess. No SA, NC, ND, no recognisable music, no talk one can follow.
- Leave sites alone that shut out programs; ask slowly, with an honest name.
- Nobody can judge a sound by numbers alone. Look at `sheet.png`, then listen.
- `aside` holds what is cut but not in the game: a gong for the tram, a street seller whose words nobody has checked, a call to prayer. Take an id out of `ASIDE` in `build.py` to let it in; for the call see `src/modules/gameplay/ambience/adhan.ts`.
