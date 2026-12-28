# wiring — what in the game makes which sound

```mermaid
flowchart LR
  EV[events<br/>steps, crashes, money, missions] --> GE[game-events.ts]
  VE[vehicles service] --> VV[vehicle-voices.ts] --- GB[gearbox.ts<br/>which box, what a shift does,<br/>crackle, breath]
  VV --- IG[ignition.ts<br/>belt, starter, engine, one after the other]
  VV --- DT[drivetrain.ts<br/>rpm and load for traffic without physics]
  EN[environment, water] --> WV[weather-voices.ts]
  WO[world, roads, interiors] --> SU[surroundings.ts<br/>street, tunnel, room, water,<br/>inside a car, on a motorbike]
  CA[camera] --> LI[listener.ts]
  GE & VV & WV --> ST[mix/stage.ts]
  SU & LI --> ST
```

- Every service is optional; what is missing makes no sound.
- A vehicle gets voices within 140 m (aircraft, ships and trains 2.5 km). The player's own vehicle is played without position.
- **Which gearbox** (`gearboxOf`, first rule that fits): electric or one gear: none · class race or rally: sequential · truck or bus engine: compressed air ·
  classic: by hand · super car, 7 gears or more, or a luxury tag: automatic · everything else: by hand.
- A shift starts when `vehicle.gear` changes; the drivetrain lets go for 0.12 to 0.28 s, the voice drops its load, swings when the clutch bites and gets a
  blip of gas on the way down. Of other people's vehicles only the air of trucks and buses is heard. In a hurry the lever sounds once in 0.6 s.
- The exhaust crackles only in sports, super, race, rally and tuned cars, when the pedal is lifted above 70 % of the red line, every third time, at most every 9 s.
- Skid is `vehicle.skid` of the tyre model; vehicles without one squeal when their body moves sideways.
- The street test sends 16 rays (one per frame) to the building footprints: walls on opposite sides make a canyon.
- Thunder comes with `env:thunder`; the environment has already waited for the sound to travel.
- Waves (`water.quay`) sound when water lies within 42 m of the ears, from the side where the water is.
- Animals and people are not placed here: their own modules do that.
- At most 12 vehicles sound at once: the own one and the 11 nearest (measured as a share of their reach). One neighbour honks at a time, within 25 m.
- `vehicle.alarm` chirps; it is no longer the horn.
