# relief — what stands out from walls and roofs

```mermaid
flowchart LR
  P["planBuilding()"] --> W[walls.ts<br/>balconies, entrances, cornices, brackets, pipes] & R[roofs.ts<br/>chimneys, tanks, collectors, dishes]
  W & R --> T[things.ts<br/>single pieces of equipment]
  W --> RA[rails.ts<br/>railings and window bars] --> RM[../rail-material.ts]
  T & W & R --> M[main: seen from 200 m] & F[fine: seen from 70 m]
```

Pieces are written directly into a `Soup` in the frame of their wall: u to the right, v up, d outwards. Keep them small: a cell of the old
town has 60 houses, so 100 triangles per house are 6000 triangles.
