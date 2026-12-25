# far — the city beyond the loaded tiles

```mermaid
flowchart LR
  F[(FarData boxes)] --> P[pack.ts, worker<br/>spec, colours, sorted by size] --> T[(box texture)]
  P --> H[horizon.ts<br/>what hides behind nearer houses] --> C
  P --> C[city.ts<br/>visible tiles, number of boxes by distance] --> I[instance list] --> M[material.ts<br/>box with hipped roof, hint of windows]
  T --> M
  P --> Q[mosques.ts<br/>hall, dome, minaret]
```

The box shape has a ridge at x = ±2, y = 2; the vertex shader places it from width, depth and roof rise, 0 = flat roof.

**Horizon.** From the street most of the city stands behind the next houses. `horizon.ts` keeps the steepest blocked line of sight for 360 directions, made from the lower quarter of the roofs of each densely built square (128 m near, whole tiles beyond 1.5 km). Tiles from 900 m on are left out when all of them lies below; of the others only the houses that rise above it are drawn. The mid ring of `buildings` asks `hides(key)` too. It runs again after 24 m of walking or 2 m of climbing. From a roof or an aircraft nothing is hidden.
