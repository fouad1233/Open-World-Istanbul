# core/math

```mermaid
flowchart LR
  rng[rng.ts<br/>SeededRng, hash32, hash2] --> same[same seed → same city]
  geo[geo.ts<br/>GeoFrame, headingToYaw, tileKey] --> map[latitude, longitude ↔ metres]
  hash[spatial-hash.ts] --> near[find what is near]
  line[polyline.ts] --> along[move along a line]
  scalar[scalar.ts<br/>clamp, lerp, damp, angle difference] --> all[everywhere]
```

`Math.random()` is forbidden in world content: a tile must look the same at every visit. Use `ctx.rng('name')` or `hash2(x, z)`.
`headingDeg` (data files): 0 = north, clockwise. `yaw` (code): 0 = −Z, counter-clockwise. Conversion: `headingToYaw`.
