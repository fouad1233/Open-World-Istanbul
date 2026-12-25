# galata-bridge/landmarks/parts

```mermaid
flowchart LR
  M[(tiles: deck 5169873, steps)] -.->|measured| A[axis.ts<br/>line, gates, stairs, rows, boardwalks]
  A --> R[road-level.ts]
  A --> L[lower-level.ts]
  R --> R1[railing round the parapet of the map] & R2[rods, buckets, stools] & R3[lamps, spots]
  L --> L1[floor, piles, rooms, kitchens] & L2[stairs at the four towers] & L3[boardwalks to the quays]
```

Stations `s` run from Eminönü (0) to Karaköy (462), `side` 1 is the Marmara side, -1 the Golden Horn. The steps of the map at the four towers are removed by `clear` in `district.json`; the stairs here start at the same
openings of its parapet (`STAIRS`).
