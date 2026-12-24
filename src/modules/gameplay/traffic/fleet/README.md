# fleet — vehicles, people, the player

```mermaid
flowchart LR
  P[player, camera, hour] --> SP["spawner.ts<br/>how many, where, who may go"]
  DE[demand.ts] --> SP
  MI["mix.ts, wealth.ts<br/>which vehicle"] --> F
  SP --> F["fleet.ts<br/>agent and vehicle"] --> V[(vehicles)]
  MO["motorist.ts<br/>figures at the wheel"] --> F
  ST["street-marks.ts<br/>zebras, bus stops"] --> LO["lookout.ts<br/>what is on the road"] --> F
  F -->|hit| AF[aftermath.ts] -->|adopt| F
  SE[sea.ts: boats]
```

| File | Job |
| --- | --- |
| `demand.ts` | Vehicles per kilometre by road class and hour, rush hour on the bridges |
| `spawner.ts` | Places out of sight; the radius shrinks where streets are full, so that it is dense around the player |
| `mix.ts`, `wealth.ts` | Taxis everywhere, buses on wide roads, lorries in industry, expensive cars in Bebek |
| `fleet.ts` | Brings, recycles (same car, new street), shows; bus stops, fares, hazard lights in the second row |
| `lookout.ts` | Obstacles for the simulation; about five looks a second per driver |
| `motorist.ts` | Light figure on the driver's seat, becomes a real person outside |
| `aftermath.ts`, `words.ts` | Shock, shouting, revenge, driving on, or a wreck |
| `sea.ts` | Up to seven boats that are under way |
