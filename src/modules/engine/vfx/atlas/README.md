# vfx/atlas

```mermaid
flowchart LR
  N[noise.ts] --> P[paint.ts<br/>one painter per sprite] --> J[../jobs/atlas.ts, worker] --> T[(2048 × 1024 sheet<br/>256² noise)]
  C[cells.ts<br/>which sprite is where] --> P & M[materials]
```

Red = density, green = heat or brightness, blue and alpha = surface normal. Every painter is a function of x and y in -1..1.
