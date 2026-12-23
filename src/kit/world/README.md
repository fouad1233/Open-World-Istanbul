# kit/world — tile data

Brings the map files into the form the game uses. Format: [`docs/world-format.md`](../../../docs/world-format.md)

```mermaid
flowchart LR
  B[(.owt)] --> D[decode-tile.ts] --> P[zones.ts: terrain patches] --> C[clear zones] --> T[TileData]
  S[TileSource<br/>can be copied to a worker] --> O["openTile(source)"] --> B
  T --> H["heights.ts: sampleHeight, nodeNormal, gridIndices"]
  F[(far.owc)] --> FD[decode-far.ts] --> U[FarData]
```

- **In a worker:** `const tile = await openTile(input.source)`; the result is cached, treat it as read-only.
- **Height:** a 4 m cell is split along the south-west to north-east diagonal. The picture (`gridIndices`), `sampleHeight` and Rapier use the same triangles; a test compares all three.
- **Tables:** the order of `GROUND`, `BUILDING_KINDS`, `EDGE`... is part of the file format; add only at the end.
- `centre`, `pickPolygons`: small operations on polygon sets.
