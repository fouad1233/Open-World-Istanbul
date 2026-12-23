# music/engine — programme, mixer, clock

```mermaid
sequenceDiagram
  participant R as radio module
  participant P as StationPlayer (main thread)
  participant W as worker: StationRenderer
  R->>P: station.start(ctx, output, seed)
  P->>W: seek to "context time + offset"
  W-->>P: 5 short chunks, then 1 s chunks (PCM, title, lines)
  P->>P: AudioBufferSource on the audio clock
  P->>W: more, whenever less than 9 s are ready
```

| File | Task |
| --- | --- |
| `programme.ts` | Endless list of songs, jingles and links. Only plans are made, so "what is on after five hours" takes milliseconds. |
| `score-player.ts` | One score: instruments, inserts, panning, ducking, room, echo. |
| `renderer.ts` | The programme bus: overlapping items, tape, equaliser, compressor, limiter. |
| `worker-host.ts`, `protocol.ts` | The two ends of the message channel. |
| `station-player.ts` | Lines chunks up without a gap. Requests follow finished chunks, not timers, so a throttled background tab keeps playing; after a longer freeze it seeks to the right second. |

All stations of an AudioContext share its clock: leave a station for a minute and its song is a minute further.
