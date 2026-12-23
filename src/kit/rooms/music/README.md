# kit/rooms/music — the band in the corner

```mermaid
flowchart LR
  F[fasil.ts<br/>clarinet, violin, kanun, darbuka] & O[oud.ts<br/>oud, ney, bendir] --> P[programs.ts<br/>fasil, oud, gramophone] --> W[*-worker.ts] --> N[index.ts<br/>playMusic: a positional sound]
```

Composed by `kit/music` in a worker, played through the `audio` service as `room-music.<kind>`. One small file per worker, because Vite needs the path written out. `music.test.ts` measures loudness, peaks and holes.
