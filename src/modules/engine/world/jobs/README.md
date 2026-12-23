# world/jobs

```mermaid
flowchart LR
  S[TileSource] --> O["open.ts<br/>decode, patch, clear, index"] --> D[TileData + TileIndexData]
  B[(far.owc)] --> F[far.ts] --> FD[FarData]
  T[tile files + shapes] --> A[averages.ts<br/>mean height in a shape] --> N[numbers]
  X[tx, tz] --> Y[synthetic.ts<br/>invented city] --> S
```

`open` moves its result to the main thread and leaves the original in the worker's tile cache, where the layer jobs find it with `openTile(source)`.
