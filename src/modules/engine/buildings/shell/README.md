# shell — walls and roofs of a tile

```mermaid
flowchart LR
  P["planBuilding()"] --> SH[shell.ts<br/>all buildings of a tile] --> W[wall-rows.ts<br/>24 numbers per wall]
  SH --> R[roof.ts<br/>planes, eaves, parapets, stair hut] & C[canopy.ts<br/>open roofs] & X[../special]
  P --> G[gateway.ts<br/>passages for streets] --> S
  R & C & X --> S[soup.ts<br/>triangles for the solid material] --> T[Triangles<br/>colliders per 128 m cell]
```

`near` adds eaves boards, soffits and the inner sides of parapets; everything else is equal on both levels.
