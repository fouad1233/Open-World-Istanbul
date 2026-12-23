# street-props/live

```mermaid
flowchart LR
  T[tile arrives] --> F[prop-field.ts<br/>LiveTile, list by distance and view] --> S[shape-pool.ts<br/>instanced meshes of one kind]
  T --> N[name-signs.ts] & U[furnish.ts<br/>lights, spots, signals]
  F --> K[knock-over.ts] -->|hidden, touch| F
  C[city-lights.ts<br/>points and pools of light]
```

- The list is made again after 5 m, 10° or a change (`touch`), never every frame. Matrices are relative to a corner near the camera, so they stay exact 15 km from the middle of the map.
- Levels of detail and the end of sight follow the size of the thing (`ShapePool.reach`), times `stretch` for the quality preset.
- `NameSigns` paints one text per main-thread task; a square of 64 m is one draw call.
