# streets/jobs

```mermaid
flowchart LR
  S["TileSource + bridge ways"] --> T["tile.ts<br/>openTile → buildStreets"] --> B["buffers of 4 meshes + collision cells (moved, not copied)"]
```

`streets/tile` runs once when a tile comes near. The work itself is in [`../build`](../build/README.md).
