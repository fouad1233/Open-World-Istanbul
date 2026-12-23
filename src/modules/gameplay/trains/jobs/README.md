# jobs

```mermaid
flowchart LR
  T[TrackScene] --> S[scene.ts] --> M[ModelData]
```

`trains/scene` runs `scenery/draw.ts` in a worker: 5 to 60 ms per platform or 48 m of tunnel.
