# Skeletons

```mermaid
flowchart LR
  B[bones.ts<br/>names, parents] --> S[skeleton.ts<br/>set, reach, write]
  S -->|3 x 4 matrices| T[(motion texture)]
```

- Bind pose: standing, all bone frames parallel to the model, all rotations zero. +X lifts the nose, +Y turns left.
- `reach` bends a leg so that the ball of the foot lands on a point: hind knees forwards, elbows backwards.
