# special — buildings no facade can stand for

```mermaid
flowchart LR
  S["spec.special"] --> I[index.ts<br/>footprint box, direction, level of detail] --> M["neighbourhoodMosque()<br/>@kit/ottoman"] & C[church.ts] & T[tower.ts]
  M & C & T --> P[mesh of the tile + colliders]
```

New kind: add it to `special` in `@kit/facade/types.ts`, to `specialOf` and to `BUILDERS`. A builder draws around the middle of the footprint,
entrance to -Z, inside `width` x `depth`. Near tiles use detail level 0, mid tiles level 1.
