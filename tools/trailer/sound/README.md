# Sound of the trailer

The music is an edit of *In the Hall of the Mountain King* (Grieg, Musopen, Public Domain Mark 1.0): whole four-bar phrases, so every join falls on a downbeat. Drums, darbuka, risers, whooshes, booms and key clicks are made in code; the rest are recordings of `public/sounds`.

```mermaid
flowchart LR
  R[public/music/mountain-king.mp3] --> A[analyse.py<br/>beats of the recording] --> M[music.py<br/>the edit] --> B[beats.json<br/>everybody cuts to this]
  M --> X[mix.py]
  S[synth.py] --> E[events.py<br/>cues] --> X
  P[public/sounds] --> E
  C[../cut.json] -.-> E
  V[voice.wav] -.-> X
  X --> W[music.wav, sfx.wav, mix.wav] --> K[check.py<br/>numbers and mix.png]
```

```bash
python3 tools/trailer/sound/mix.py --out <folder> [--cut tools/trailer/cut.json] [--voice voice.wav]
python3 tools/trailer/sound/check.py --out <folder>
```

| File | What |
| --- | --- |
| `audio.py` | reading, writing, filters, the limiter |
| `beats.json` | sections, beats, bars, accents (`strength` 1 = the biggest) and the edit, in seconds of the film |
| `voice-tr.md`, `voice-en.md`, `.srt` | the text for the voice, with times and hints |

**Cues.** `cut.json` may list `events` (or be a list): `{ "t": 12.3, "name": "whoosh", "gain": 1, "pan": 0, "seconds": 0.6 }`.
Names: `key enter whoosh boom riser ferry gulls gull tram engine siren helicopter rain sea quay wind tea cat purr horn skid motorcycle boat plane jet crowd market wings canopy pour v10 gear thunder`.
A name that is listed replaces all default cues of that name (`gain` 0 silences one); other names keep their defaults.
A `whoosh` and a `jet` are loudest at `t`, a `riser` ends at `t`, everything else starts there.

**Voice.** One file that starts with the film. Music sinks by 8 dB and the cued sounds by 3 dB while it speaks.

**Credits** the film has to carry (CC BY recordings in the mix): the authors of `animal.gull` and `animal.gull-laugh` (CC BY 4.0) and of `weather.rain` (CC BY 3.0), as listed in [`public/sounds/README.md`](../../../public/sounds/README.md).

**Debugging.** Nobody has to listen to find a fault: `check.py` prints the level per section, how far each accent lies from an onset and the joins, and draws `mix.png`.
