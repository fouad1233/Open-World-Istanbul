# galata-bridge/landmarks

```mermaid
flowchart LR
  A[parts/axis.ts] --> R[parts/road-level.ts] & L[parts/lower-level.ts]
  R & L --> G[galata-koprusu.ts<br/>+ lifting span, 4 towers, quay stairs, blue light line]
```

`galata-koprusu.ts` puts the bridge together. Origin: sea level below the middle of the lifting span, not turned (x east, z south). Anchors: `fishing.N`, `lean.N` at the railing, `sit.table.N`, `queue.N` at the restaurants,
`photo.N` beside the towers. The [parts](parts/README.md) say how it is built.
