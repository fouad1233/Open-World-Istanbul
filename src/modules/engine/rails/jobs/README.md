# jobs

```mermaid
flowchart LR
  T["rails/tile<br/>tile, ropes, third rail"] --> B[tracks/build.ts] --> R["RailTile: meshes, wires, bed, masts"]
```

`tile.ts` opens the tile in the worker and hands the buffers over without a copy.
