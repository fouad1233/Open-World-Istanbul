# vehicles/view — what one sees

```mermaid
flowchart LR
  S[stage.ts<br/>distance → level] -->|"0: up to 25 m"| N[near.ts<br/>nodes, doors, dents]
  S -->|"1: to 190 m, 2: to the horizon"| F[far.ts<br/>one batch per vehicle and level]
  N & F --> L[lamp-material.ts<br/>seven lamp kinds, switched by numbers]
  F --> M[far-material.ts<br/>whole car = one draw call]
  S --> K[contact.ts<br/>dark strip under every car]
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
| `far.ts` | Instanced copies with paint colour and lamp state per copy, one draw call for each model and level |
| `far-material.ts` | Joins body, panes and lamps of a level into one geometry; the material reads no texture, every choice is made per vertex |
| `car-materials.ts` | `fine` (up to 15 m: lacquer over flakes, orange peel, beads of rain), `plain` (one glossy layer), `trim` (tyres, chrome, seats), `glass`. All mirror the one sky cube of `environment` |
| `contact.ts` | Contact shadow of all vehicles up to 70 m, one draw call; none under a car that has left the ground |
| `samples.ts` | Has the shaders of all surfaces written behind the loading screen, with a taxi as the model |
| `lamp-material.ts` | Lamps are a mesh of their own; attribute `kind` picks the state, no material per car |
| `riding-lamps.ts` | Carries lamps along that sit on a handlebar or a boot lid |
| `beams.ts` | Registers lamps with `lights`: halo for all, real light for the nearest |
| `dents.ts` | Pure vertex work, tested in Node |
| `debris.ts`, `fumes.ts` | Loose parts as physics bodies; emitters of `vfx` |

Distances are for a car of 4.5 m; a ferry keeps its details much further away. They grow with a telephoto lens.

Paint with baked shade (`ao` < 0.9) is a panel gap: dark close up, and it melts into the panel before it gets thinner than a pixel.
A browser allows 16 variables between vertex and fragment stage, and skin plus shadows use most of them: a new `varying` in `trim` can make every tyre disappear (console: "exceeds the maximum").

Debugging: F3 → *Vehicles* → "near / middle / far / hidden". A car without lamps has no `headlight` / `taillight` / `indicator` materials in its model.
