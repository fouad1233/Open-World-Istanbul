# roads/routing — the way from A to B

```mermaid
flowchart LR
  Q["route(from, to)"] --> N[nearest road of the main network] --> S["router.ts: A*<br/>larger roads far from both ends"] -->|nothing found| F[A* over everything]
  C[cost.ts<br/>seconds per arc and per turn] --> S
  L[landmarks.ts<br/>times to 8 far corners] -->|lower bound| S
  S --> R[Route<br/>edges, points]
```

- A car remembers the arc it came by, so turns cost time: left 6 s, right 2.5 s, back 40 s, a light 7 s. On foot only the junction counts.
- The result is not always the very best one: the bound is stretched by 5 %, and in the middle of a long way side streets are left out. The test allows 15 % for one route and 3 % on average; in fact half of the routes are optimal.
- Until the landmark tables have arrived the straight line is the bound: right, but about five times slower.
