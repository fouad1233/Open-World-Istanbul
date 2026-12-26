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

**No grid-lock.** A driver *claims* the curve through a junction before entering and only when there is room behind it. Inside, whoever is nearer to the meeting point goes first, so nobody can wait in a circle. After some seconds of waiting gaps get smaller; what still stands after 30 s disappears when nobody looks.

**Temperament.** One number, `rude`, moves speed, distance, gaps, horn and politeness at zebras together. Couriers ride between the lanes (`slim`).

## One simulated hour

`TRAFFIC_HOUR=1 npx vitest run src/modules/gameplay/traffic/traffic.city.test.ts --silent=false`, 18:00, 60 vehicles, player stands still:

| | Taksim | Levent | Kadıköy |
| --- | --- | --- | --- |
| driven km, mean km/h | 1229, 21 | 1288, 22 | 1100, 19 |
| mean km/h primary / secondary / tertiary / residential | 26 / 18 / 28 / 19 | 26 / 22 / 9 / 25 | 21 / – / – / 18 |
| pairs that ever touched, longer than 2 s | 172, 48 | 207, 15 | 28, 2 |
| longest wait without a red light | 44 s | 80 s | 30 s |
| red lights run (of all junctions passed) | 0 | 46 (0.16 %) | 19 (0.07 %) |
| CPU per frame | 0.05 ms | 0.05 ms | 0.04 ms |

Taksim's waits nearly all come from one queue in Tak-ı Zafer Caddesi: one lane, three junctions within 70 m.

Contacts are rectangles that overlap by more than 10 cm, mostly in junctions made of several nodes a few metres apart. Led cars pass through each other then; nobody is hurt.
