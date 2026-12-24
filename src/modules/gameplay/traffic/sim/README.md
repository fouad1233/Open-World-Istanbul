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
| `traffic-sim.ts` | The step: looks along the way, brakes for the worst, moves, claims junctions |
| `crossing.ts` | Right of way: bigger road, roundabout, straight before left, right before left; patience runs out |
| `choice.ts` | Where a wanderer goes, which lane is worth it |
| `passing.ts` | Double-parked cars, wrecks, alleys too narrow for two |
| `way.ts` | A route to an address |

**No grid-lock.** A driver *claims* the curve through a junction before entering and only when there is room behind it. Inside, whoever is nearer to the meeting point goes first, so nobody can wait in a circle. After some seconds of waiting gaps get smaller; what still stands after 30 s disappears when nobody looks.

**Temperament.** One number, `rude`, moves speed, distance, gaps, horn and politeness at zebras together. Couriers ride between the lanes (`slim`).

## One simulated hour

`TRAFFIC_HOUR=1 npx vitest run src/modules/gameplay/traffic/traffic.city.test.ts --silent=false`, 18:00, 60 vehicles, player stands still:

| | Taksim | Levent | Kadıköy |
| --- | --- | --- | --- |
| driven km, mean km/h | 1270, 21 | 1335, 23 | 1071, 18 |
| mean km/h primary / secondary / tertiary / residential | 27 / 18 / 28 / 19 | 26 / 21 / 11 / 26 | 20 / – / – / 18 |
| pairs that ever touched, longer than 2 s | 127, 27 | 202, 13 | 25, 3 |
| longest wait without a red light | 42 s | 100 s | 38 s |
| red lights run (of all junctions passed) | 0 | 1.2 % | 0.6 % |
| CPU per frame | 0.05 ms | 0.05 ms | 0.04 ms |

Contacts are rectangles that overlap by more than 10 cm, mostly in junctions made of several nodes a few metres apart. Led cars pass through each other then; nobody is hurt.
