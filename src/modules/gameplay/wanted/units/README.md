# units — who comes

```mermaid
flowchart LR
  D[dispatch.ts] -->|spawns| C[patrol-car.ts<br/>car, bike, armoured truck, water cannon] & B[road-block.ts] & H[helicopter.ts] & S[boat.ts]
  C & B -->|let out| O[officer.ts<br/>arrests or shoots]
  B --> SP[spikes.ts] -->|puncture| K[(combat)]
  H --> L[searchlight.ts]
  O -->|engage| K
  C & S -->|setTask| T[(drivers)]
```

Everything here is a `Unit` (`../scene.ts`): `update`, `sees`, `leave`, `done`.

- **Officer**: below `lethal` runs after the player and lays a hand on the shoulder; otherwise `combat.engage`. Ordinary officers of the city are borrowed, not doubled.
- **Patrol car**: at one star stays behind, from two on rams. Stops 22 m from somebody on foot and lets the officers out; they run back when the player drives off.
- **Road block**: leaves a gap with spikes in it. Everybody who crosses them loses air, police included.
- **Helicopter**: led kinematically, circles 30 m above roofs, flies off for fuel after 70 s.
- **Boat**: driven by the skipper of `drivers`.
