# wheel — choosing a weapon

```mermaid
flowchart LR
  I[mouse, stick, finger] --> W[wheel.ts] --> S[sectors.ts<br/>pure: direction to sector, ring shape]
  L[silhouettes.ts<br/>outline per weapon, 64 x 32] --> W
  A[(arsenal)] --> W -->|let go| P[weapon in the hand]
```

The view stands still while the mouse points: the wheel turns the camera back by what the mouse is about to turn it. Weapons without an own outline use that of their kind.
