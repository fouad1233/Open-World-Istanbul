# jobs

```mermaid
flowchart LR
  V[view/game-view.ts] -->|missions/ramp| R[ramp.ts<br/>planks and scaffolding] -->|ModelData| V
```

The collider of the ramp is a wedge made by `game-view.ts`.
