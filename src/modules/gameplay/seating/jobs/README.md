# seating/jobs

```mermaid
flowchart LR
  S[TileSource] --> E["edges.ts<br/>quay rims, stairs, low walls, railings"] --> A["Float32Array<br/>x, y, z, yaw, kind"] --> L[edge-layer.ts]
```
