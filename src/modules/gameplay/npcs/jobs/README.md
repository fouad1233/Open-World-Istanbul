# npcs/jobs — work in the worker

```mermaid
flowchart LR
  S[TileSource, bridges] --> G[grid.ts] --> P[nav/paint.ts] --> F[FootGrid]
```

One job per near tile.
