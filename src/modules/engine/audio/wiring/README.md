# wiring — what in the game makes which sound

```mermaid
flowchart LR
  EV[events<br/>steps, crashes, money, missions] --> GE[game-events.ts]
  VE[vehicles service] --> VV[vehicle-voices.ts] --- DT[drivetrain.ts<br/>rpm and load for traffic without physics]
  EN[environment, water] --> WV[weather-voices.ts]
  WO[world, roads, interiors] --> SU[surroundings.ts<br/>street, tunnel, room, water]
  CA[camera] --> LI[listener.ts]
  GE & VV & WV --> ST[mix/stage.ts]
  SU & LI --> ST
```

- Every service is optional; what is missing makes no sound.
- A vehicle gets voices within 220 m (aircraft, ships and trains 2.5 km). The player's own vehicle is played without position.
- Skid comes from the sideways speed of the body, so it works for every controller.
- The street test sends 16 rays (one per frame) to the building footprints: walls on opposite sides make a canyon.
- Thunder, animals and people are not placed here: `weather.thunder` belongs to whoever draws the lightning, the rest to the ambience module.
