# vehicles/view — what one sees

```mermaid
flowchart LR
  S[stage.ts<br/>distance → level] -->|"0: up to 42 m"| N[near.ts<br/>nodes, doors, dents]
  S -->|"1: to 190 m, 2: to the horizon"| F[far.ts<br/>one batch per vehicle and level]
  N & F --> L[lamp-material.ts<br/>seven lamp kinds, switched by numbers]
  S --> B[beams.ts<br/>lamps → lights service]
  S --> U[fumes.ts<br/>smoke, fire]
  N --> D[dents.ts<br/>bends vertices]
  R[samples.ts<br/>shaders ahead of time] --> C[car-materials.ts]
  N --> C
  S --> P[debris.ts<br/>torn-off doors]
```

| File | What |
| --- | --- |
| `stage.ts` | Chooses the level for every vehicle, writes the transforms, reacts to blows and explosions; lamps beyond 40 m blink 15 times a second |
| `near.ts` | One detailed vehicle. Its geometry is shared until it is damaged; then positions and normals become its own |
| `far.ts` | Instanced copies with paint colour and lamp state per copy |
| `samples.ts` | Has the shaders of all surfaces written behind the loading screen, with a taxi as the model |
| `lamp-material.ts` | Lamps are a mesh of their own; attribute `kind` picks the state, no material per car |
| `riding-lamps.ts` | Carries lamps along that sit on a handlebar or a boot lid |
| `beams.ts` | Registers lamps with `lights`: halo for all, real light for the nearest |
| `dents.ts` | Pure vertex work, tested in Node |
| `debris.ts`, `fumes.ts` | Loose parts as physics bodies; emitters of `vfx` |

Distances are for a car of 4.5 m; a ferry keeps its details much further away. They grow with a telephoto lens.

Debugging: F3 → *Vehicles* → "near / middle / far / hidden". A car without lamps has no `headlight` / `taillight` / `indicator` materials in its model.
