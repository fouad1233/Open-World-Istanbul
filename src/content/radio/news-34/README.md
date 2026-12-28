# Haber 34 92.7 (news-34)

Talk radio: invented news, traffic, weather and callers that fit the hour and the weather of the game, over quiet music. Presenter: Nevin Tokgöz. The words reach the player as subtitles (and are spoken if the browser has a local Turkish voice).

```mermaid
flowchart LR
  E[environment service] -->|watchScene: hour, weather| I[index.ts]
  E2[records.ts<br/>quiet recordings] & X[words.ts<br/>slogans, links] --> I
  I --> D[desk.ts<br/>wraps the station player]
  N[news.ts] --> D
  Q[pool.ts<br/>every sentence, tr and en] --> N
  D -->|title + timed lines| R[radio module: subtitles]
```

| File | Task |
| --- | --- |
| `desk.ts` | Wraps the station player; each new stretch of music gets the next segment: headlines, traffic, weather, callers |
| `news.ts` | Pure: one segment from scene and dice, lines about ten seconds apart |
| `pool.ts` | All sentences: headlines, adverts, traffic per time of day, sky per weather, callers |
| `records.ts` | Quiet recordings under the talk, played at half their loudness (another 8 dB less while a voice speaks), and the ident; written by `tools/music/build.py` |

The `watchScene` hook is declared in [`src/contracts/ext/radio-scene.ts`](../../../contracts/ext/radio-scene.ts) and called once by the `radio` module.
Without an `environment` service the bulletins leave out the time and assume a few clouds.
