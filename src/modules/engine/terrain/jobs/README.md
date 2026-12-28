# terrain/jobs

```mermaid
flowchart LR
  S[TileSource] --> T["tile.ts<br/>openTile, normals, colours, lowest and highest point"] --> P[tile-pool.ts]
  S --> Q["shore.ts<br/>null, or the ground at a quay for bodies"] --> C[collider in index.ts]
  F["FarData: heights, classes"] --> J["far.ts<br/>terrain of the whole city, noise texture"] --> G[far-ground.ts]
```

`tile` runs once per tile, also when it is shown in both rings. `far` runs once at the start.
