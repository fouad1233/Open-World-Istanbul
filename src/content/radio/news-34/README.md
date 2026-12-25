# Haber 34 92.7 (news-34)

Talk radio: invented news, traffic, weather and callers that fit the hour and the weather of the game, over quiet music. Presenter: Nevin Tokgöz. The words reach the player as subtitles (and are spoken if the browser has a local Turkish voice).

```mermaid
flowchart LR
  E[environment service] -->|watchScene: hour, weather| I[index.ts]
  W[worker.ts] --> P[program.ts] --> B[beds.ts] & J[jingle.ts] & X[words.ts]
  I --> D[desk.ts<br/>main thread]
  W -->|item on air| D
  N[news.ts] --> D
  Q[pool.ts<br/>every sentence, tr and en] --> N
  D -->|title + timed lines| R[radio module: subtitles]
```

| File | Task |
| --- | --- |
| `desk.ts` | Wraps the music player; each new stretch of music gets the next segment: headlines, traffic, weather, callers |
| `news.ts` | Pure: one segment from scene and dice, lines about ten seconds apart |
| `pool.ts` | All sentences: headlines, adverts, traffic per time of day, sky per weather, callers |
| `beds.ts` | Marimba news bed, bossa traffic bed, vibraphone weather bed |

The `watchScene` hook is declared in [`src/contracts/ext/radio-scene.ts`](../../../contracts/ext/radio-scene.ts) and called once by the `radio` module.
Without an `environment` service the bulletins leave out the time and assume a few clouds.
