# radio — stations, dial, other people's radios

Provides the `radio` service. Stations are found by scanning `src/content/radio/*/index.ts`.

```mermaid
flowchart LR
  K[R / T keys] --> T[tuner.ts<br/>service, memory per vehicle] --> R[receiver.ts<br/>dial, static, tone] -->|music bus| A[audio service]
  V[vehicle:entered / left] --> T
  G[content/radio/*] --> B[broadcast.ts<br/>one player per station, at most 3]
  B --> R & S[speakers.ts<br/>filters for car, shop, open]
  L[street.ts<br/>nearest loud cars and shops] --> S -->|ambience bus, placed in space| A
  R --> P[presenter.ts<br/>subtitles, Turkish voice]
  T -->|radio:changed, radio:song| H[HUD]
```

| File | Task |
| --- | --- |
| `choice.ts` | Pure rules: which vehicles have a radio, first station of a car, who plays loud, shop hours |
| `broadcast.ts` | Starts and stops stations; a station runs on for 25 s after the last listener, at most two of them |
| `receiver.ts` | 0.32 s of static at least, then the station fades in and opens up |
| `static-noise.ts` | Hiss, crackle and the whistle of the dial |

- Recordings are part of a station's signal, so the dial, the static and the filters for cars and shops act on them too.
- `radio.wheel()` gives the entries for a station wheel; `radio.speaker(station, position, 'open')` puts a radio into a beach bar.
- The radio of a car the player left goes on, muffled, while its engine runs.
- Setting `radioVoice: false` keeps the presenter silent; the subtitles stay.
- F3 → Radio shows station, item and the number of running stations. No sound at all: the browser waits for a first click (`audio.context` is null until then).
