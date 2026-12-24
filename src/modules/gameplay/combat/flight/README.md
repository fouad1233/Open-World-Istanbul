# flight — what is thrown or launched

```mermaid
flowchart LR
  H[hands.ts] --> P[projectiles.ts<br/>path, bounce, arrival]
  S[shapes.ts<br/>models] --> P
  P -->|blast| B[../blast.ts]
  P -->|fire| F[fires.ts<br/>burning petrol, 9 s]
  P -->|noise| K[seven bangs, everybody runs]
  P -->|splat, thump| N[an insult and an answer]
```

Steps with a ray per frame, so nothing flies through a wall. `fuse` in the definition = bounces and goes off later. A new thing needs a shape in `shapes.ts` (nose to -Z) and an entry in `content/weapons/thrown.ts`.
