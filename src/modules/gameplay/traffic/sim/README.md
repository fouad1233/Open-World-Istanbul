# sim — who drives how

Pure logic: numbers in, numbers out. `TrafficSim.step(dt)` moves every `Agent`; the game only copies the result to the vehicles.

```mermaid
flowchart LR
  A[Agent + Temper] --> D{decide}
  L[choice.ts: way, lane] --> D
  P[passing.ts: round obstacles] --> D
  D -->|gap to the car ahead| I["follow(): IDM"]
  D -->|end of the road| C["crossing.ts: mayGo?<br/>clear, room behind, priority"]
  D -->|red| S[stop line]
  I & C & S --> M["move: s, u, v"] --> B["pose: front axle on the line,<br/>rear axle dragged"]
```

| File | Job |
| --- | --- |
| `agent.ts` | State of one driver, temperament, the intelligent driver model |
| `traffic-sim.ts` | The step: looks along the way, brakes for the worst, moves, claims junctions; a driver decides in every second picture, the car moves in all of them |
| `crossing.ts` | Right of way: bigger road, roundabout, straight before left, right before left; patience runs out |
| `choice.ts` | Where a wanderer goes, which lane is worth it |
| `passing.ts` | Double-parked cars, wrecks, alleys too narrow for two |
| `way.ts` | A route to an address |

**No grid-lock.** A driver *claims* the curve through a junction before entering and only when there is room behind it. Inside, whoever is nearer to the meeting point goes first. What dissolves the rest:

- somebody who has waited 12 s at a junction is *starved*: nobody else may enter before them; a claim of somebody who stands is given back after 4 s;
- two that wait for each other although there is room: after 7 s one goes; after 16 s without room a wanderer takes another street;
- behind a parked car a driver asks for a gap (`asks`), others let it in (`givesWay`), it squeezes out with the wheels turned, and after 9 s it takes the kerb;
- a person who only stands at the edge of the lane is passed closely after 5 s;
- what still stands after 30 s disappears when nobody looks.

**Temperament.** One number, `rude`, moves speed, distance, gaps, horn and politeness at zebras together. Couriers ride between the lanes (`slim`).

## Measured: ten simulated minutes, 60 vehicles, a parked car at every kerb

`TRAFFIC_LONG=1 npx vitest run src/modules/gameplay/traffic/flow.city.test.ts --silent=false`. Share of time that cars have stood longer than 20 s without a red light, at 18:12 (at 1:00), before and after the repair of grid-lock:

| | before | now | | before | now |
| --- | --- | --- | --- | --- | --- |
| Barbaros | 6.8 (2.2) % | 0.4 (0.8) % | Taksim | 18.5 (0.9) % | 0.4 (0.9) % |
| coast road | 11.3 (1.7) % | 0.0 (0.0) % | Üsküdar | 19.3 (0.5) % | 1.9 (0.3) % |
| Karaköy | 27.1 (0.6) % | 0.5 (0.1) % | Kadıköy | 1.1 (0.4) % | 0.0 (0.1) % |
| coast road north | 5.3 (0.6) % | 0.2 (0.2) % | second bridge | 0.7 (0.9) % | 0.5 (0.2) % |
| Fatih | 13.0 (2.8) % | 0.0 (0.1) % | E-5 | 0.6 (1.1) % | 0.6 (0.0) % |

Motorways run at 79 to 99 % of the limit (before 67 to 92 %). A test without parked cars says little: they were the main cause.

Contacts are rectangles that overlap by more than 10 cm, mostly in streets narrower than two cars and in junctions made of several nodes. Led cars pass through each other then; nobody is hurt.
