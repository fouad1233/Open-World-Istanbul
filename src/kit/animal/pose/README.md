# Movements

A clip is a function `t → pose`, `t` = 0..1. Lengths are written in leg lengths, so one clip fits cat, dog and horse.

```mermaid
flowchart LR
  C[beast-clips.ts<br/>gaits, sitting, sleeping] --> P[beast-pose.ts<br/>trunk, resting on the ground, tail, legs] --> R[rig/skeleton.ts]
  V[bird-clips.ts<br/>steps, pecking, wing beat] --> R
```

`step` is the heart of all gaits: during the stance the paw stands still on the ground. The tests measure that.
