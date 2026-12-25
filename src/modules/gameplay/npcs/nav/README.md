# npcs/nav — where people can walk

```mermaid
flowchart LR
  T[tile, bridges] --> P[paint.ts<br/>ground, decks, zebras, walls, edges] --> C[(cells.ts<br/>kind, room, clutter in one byte)] --> F[foot-map.ts<br/>all sheets, snap, line of sight]
  L[(floors: courts, stairs<br/>and walls of landmarks)] -->|laid over the sheets| F
  L --> S[ledge.ts<br/>a step to sit on]
  F --> A[path.ts<br/>A*, corners, kerbs]
  G[road graph] --> R[routes.ts<br/>the next street, the pavement there] --> A
```

`room` is the distance to the next wall in metres, 0-7. `clutter` = a tree, or something people ran into (`learn`). The prices of the ground stand in `find` (`path.ts`). A path is a list of corners; `cross` marks the stretch over a road, the corner before it is the kerb.
