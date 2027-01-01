# Sound of the trailer

The music is an edit of *In the Hall of the Mountain King* (Grieg, Musopen, Public Domain Mark 1.0): whole four-bar phrases, so every join falls on a downbeat. In the calm part *Morning Mood* of the same suite and the same orchestra takes over. Drums, darbuka, booms and key clicks are made in code; changes of scene are glides over a real kanun; the rest are recordings of `public/sounds`.

```mermaid
flowchart LR
  R[public/music/mountain-king.mp3] --> A[analyse.py<br/>beats of the recording] --> M[music.py<br/>the edit] --> B[beats.json<br/>everybody cuts to this]
  M --> X[mix.py]
  S[synth.py] --> E[events.py<br/>cues] --> X
  P[public/sounds] --> E
  N[kanun.mp3<br/>17 notes] --> G[kanun.py<br/>glides in the key of the music] --> X
  C[../cut.json] -.-> E
  T[voice.json<br/>text, seconds, speaker] --> Y[voice.py<br/>asks, cuts, lays] --> V[voice-tr.wav] --> X
  Y -.-> L[voice-tr.md, .srt]
  Q[speech.py<br/>weight, clearness, a hall] --> Y
  X --> W[music.wav, sfx.wav, mix.wav] --> K[check.py<br/>numbers and mix.png]
```

```bash
python3 tools/trailer/sound/mix.py --out <folder> [--cut tools/trailer/cut.json] [--voice voice.wav]
python3 tools/trailer/sound/check.py --out <folder>

python3 tools/trailer/sound/voice.py ask --takes <folder> [--only calm] [--seed 8]   # costs credits of the speech service
python3 tools/trailer/sound/voice.py lay --takes <folder>                              # voice-tr.wav for mix.py
python3 tools/trailer/sound/voice.py text                                              # after a change of voice.json
```

| File | What |
| --- | --- |
| `audio.py` | reading, writing, filters, the limiter |
| `beats.json` | sections, beats, bars, accents (`strength` 1 = the biggest) and the edit, in seconds of the film |
| `kanun.py`, `kanun.mp3` | changes of scene: glides that land on the cut, on the string that fits the chord, as loud as what is around them. Noise sweeps were tried first and hurt the ear |
| `voice.json` | the spoken text: one part per mood with a direction for the speaker, every line with its second and the second where it must be over |
| `beats-reel.json`, `voice-reel.json` | the same for the upright film (`--edit reel` of `music.py`, `mix.py`, `voice.py`); parts of the text without `say` are cut from the takes of the film |
| `voice.py` | asks the speech service for a part at a time, cuts it into lines by the time of every letter, lays them down |
| `speech.py` | what makes a dry voice a voice of a film |
| `voice-tr.md`, `voice-en.md`, `.srt` | the text to read and the subtitles, written by `voice.py text` |

**Cues.** `cut.json` may list `events` (or be a list): `{ "t": 12.3, "name": "boom", "gain": 1, "pan": 0, "seconds": 0.6 }`.
Names: `key enter boom glide ferry gulls gull tram engine siren helicopter rain sea quay wind tea cafe bite cat purr horn skid motorcycle boat plane crowd market wings canopy pour v10 gear thunder`.
A name that is listed replaces all default cues of that name (`gain` 0 silences one); other names keep their defaults.
A `glide` (`notes`, `seconds`, `down`) lands at `t`, everything else starts there.

**Voice.** One request per part, so that the lines hear each other. A take that says something else than the text (services repeat themselves now and then) is asked for again with another `--seed`; listen with a speech recogniser, not only with the eyes. Every line comes at the same loudness of its words, and its S is held back (`deess`): in "sür" it was louder than the word; the bed sinks only as far as the words need (9 dB below them, 4 to 11 dB down), slowly, and stays down between lines that follow each other.

**Soft ends.** A sound that breaks off hurts: cues die away under the next one (`recorded` in `events.py`), and where the picture falls silent (after the quick looks, before the calm) the last second rings on in a hall (`die_away` in `mix.py`).

**Kanun.** Notes cut from [kanun_moderate_Chromatic_moreIsolated](https://freesound.org/s/211133/) by barisbozkurt, CC0 1.0 (read on the page on 1 January 2027); nothing has to be named, we thank all the same.

**Credits** the film has to carry (CC BY recordings in the mix): the authors of `animal.gull` and `animal.gull-laugh` (CC BY 4.0) and of `weather.rain` (CC BY 3.0), as listed in [`public/sounds/README.md`](../../../public/sounds/README.md).

**Debugging.** Nobody has to listen to find a fault: `check.py` prints the level per section, how far each accent lies from an onset and the joins, and draws `mix.png`.
