# room

```mermaid
flowchart LR
  F[frame.ts<br/>local <-> world] --> R[room.ts<br/>everything that exists while inside]
  L[room-lights.ts] --> S[lights service]
  A[atmosphere.ts] -->|remembers and restores| E[fog, far plane, environment light, ambience bus]
  R --> L & A
  R --> T[site.ts<br/>what one device may touch]
```

`Room.dispose` gives back meshes, geometries, colliders, lights, spots, interactables, people and sounds.
