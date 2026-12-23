# far — the city beyond the loaded tiles

```mermaid
flowchart LR
  F[(FarData boxes)] --> P[pack.ts, worker<br/>spec, colours, sorted by size] --> T[(box texture)]
  P --> C[city.ts<br/>visible tiles, number of boxes by distance] --> I[instance list] --> M[material.ts<br/>box with hipped roof, hint of windows]
  T --> M
  P --> Q[mosques.ts<br/>hall, dome, minaret]
```

The box shape has a ridge at x = ±2, y = 2; the vertex shader places it from width, depth and roof rise, 0 = flat roof.
