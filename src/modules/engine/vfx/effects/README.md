# vfx/effects

```mermaid
flowchart LR
  R[recipes.ts<br/>layers, light, mark, reach] --> E[effects.ts<br/>bursts and emitters]
  V[view.ts<br/>distance, on screen?] --> E
  E --> S[spawner.ts<br/>recipe → particles] --> P[(pools)]
  L[lamps.ts<br/>light at a point, lent lights] --> E
  F[fireworks.ts<br/>shows and shells] --> S
```

- A new effect is a new entry in `recipes.ts`, sometimes with a new style in `../particles/styles.ts`.
- Delays are births in the future: an explosion of nine seconds is written completely in the first frame.
- Numbers of particles shrink with distance and quality; the remaining ones grow a little.
