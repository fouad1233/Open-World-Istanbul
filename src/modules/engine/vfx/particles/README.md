# vfx/particles

```mermaid
flowchart LR
  S[styles.ts<br/>how a kind moves and looks] --> T[style table] --> G[shading.ts<br/>shared uniforms, light, fire colours]
  O[pools.ts<br/>SortedPool, RingPool] --> M[particle-mesh.ts<br/>one draw call] 
  F[motion.ts<br/>path as a formula] --> O
  N[motion-nodes.ts<br/>same formula, vertex shader] --> A[sprite-material.ts<br/>smoke, fire, streaks] & B[chunk-material.ts<br/>stones, glass, leaves]
  G --> A & B --> M
```

- Sixteen floats per particle, see `F` in `motion.ts`. `motion.test.ts` compares the formula with a step-by-step simulation. **Change both copies together.**
- Light on smoke: sun (wrapped around the ball), sky, and the lamps near its place of birth, packed into one float.
- Streaks thinner than a pixel stay one pixel wide and get darker instead: sparks and rockets do not flicker in the distance.
