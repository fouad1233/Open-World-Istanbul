# kit/rooms/music: the band in the corner

```mermaid
flowchart LR
  P[(public/music<br/>recordings)] --> M[kit/music placeMusic] --> N[index.ts<br/>playMusic: a positional sound] --> A[audio service]
```

`playMusic(ctx, room, 'fasil' | 'oud' | 'gramophone', at, volume)` streams recordings from one place of the room through the `audio` service as `place-music.<kind>`. Which pieces: `place:<kind>` in [`tools/music/pieces.json`](../../../../tools/music/README.md).
