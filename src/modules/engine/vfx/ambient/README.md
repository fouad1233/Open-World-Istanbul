# vfx/ambient

Life that places have by themselves, without any other module.

```mermaid
flowchart LR
  T[map tiles] --> P[places.ts<br/>roofs, basins, bakeries, trees] --> A[ambience.ts]
  C[season, hour, wind] --> W[when.ts<br/>rate of every effect] --> A
  A --> S[seats.ts<br/>nearest places get the few emitters] --> V[VfxSystem]
  A -->|gale| Q[waves break on quays] --> V
  A -->|New Year, match nights| F[fireworks over the Bosphorus] --> V
```

One group of places is looked at every 0.2 s. `env:hour` starts the shows. Which month what happens: `when.ts`.
