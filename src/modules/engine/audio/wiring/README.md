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
- Skid is `vehicle.skid` of the tyre model; vehicles without one squeal when their body moves sideways.
- The street test sends 16 rays (one per frame) to the building footprints: walls on opposite sides make a canyon.
- Thunder comes with `env:thunder`; the environment has already waited for the sound to travel.
- Waves (`water.quay`) sound when water lies within 42 m of the ears, from the side where the water is.
- Animals and people are not placed here: their own modules do that.
