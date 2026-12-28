# trains — everything on rails and ropes, by timetable

All 16 lines of [`content/rail`](../../../content/rail/README.md) run in the whole city at once: trams, metros, Marmaray, funiculars, cable cars. Far away a train is a clock; near the player it is a vehicle with cars that bend round curves, doors, people, a cab. Provides `transit`, which `ferries` joins.

```mermaid
flowchart LR
  R[(rails service)] --> L["line/<br/>circuit, timetable, runs"]
  C[content/rail] --> L
  L --> F["fleet.ts<br/>who is near, doors, brakes for lights and people"]
  F --> T["vehicle/<br/>bends the model, a body per car"] --> V[(vehicles)]
  F --> TS{{transit}}
  J["ride/journey.ts<br/>ticket, announcements, stairs down"] --> F
  J --> S["scenery/<br/>platforms, halls, tunnels"]
  G["ride/gates.ts<br/>which door, may one now, the way in and out"] --> F
  G -->|TransitPassage| PL[(player: F)]
  G --> PR["ride/prompt.ts<br/>Tramvaya bin"]
  K["ride/driving.ts<br/>the player in the cab"] --> F
  P["ride/crowd.ts<br/>people who sit and wait"] --- F
```

## How it works

- **Clock, not physics.** `Timetable` turns a round trip into a function of time with even acceleration, so a train stands exactly at its mark. Lights, people on the rails and the train ahead only make the clock of a `Run` late; it catches up with shorter stops.
- **Riding.** Every car near the player is its own kinematic body (`Deck`); player and camera glue themselves to it. The body of the vehicle itself has no colliders.
- **On and off.** `F` near a door: `transit.passage(player)` names the door, the way of the body and what `F` will do; the same goes for the ferries. Whoever is on the way holds the train (`Fleet.hold`), and it opens its doors again. The old tram has open platforms: on and off also while it rolls slowly.
- **Nothing vanishes.** The train that carries the player, and the one just left (80 m), are never taken away. A train that belongs to no line (cheats) is released where it is left, not despawned. At the seam of the circuit the place is `run.along`, not `run.u`: with `u` = 0 the train was looked for at the other end of the line.
- **The old tram waits at its terminus** when the player comes there (`Fleet.#welcome`): the line sets its clock while nobody sees its trams, and leaves soon after the player got in. Districts therefore park no trams; `parking` skips everything on rails.
- **Turning round.** At a terminal the train leaves over a crossover and runs the other way. With the player inside, the vehicle then goes backwards (`sense` -1) until they get out.
- **Under the ground.** The map has no tunnels. `Surroundings` builds halls and tubes round the player only while they are below; the player collides with `tunnel` and not with the terrain there.
- **Driving.** `Hold E` in the cab. W power, S brake, Space doors, H bell. Points for the distance to the mark, for a soft stop and for the time.

| File | Job |
| --- | --- |
| `index.ts` | wiring, how often what is done |
| `fleet.ts` | all lines, spawning, dangers ahead, controller for `rail` |
| `transit.ts` | the common service for timetables |
| [`line/`](line/README.md) · [`vehicle/`](vehicle/README.md) · [`ride/`](ride/README.md) · [`scenery/`](scenery/README.md) · [`jobs/`](jobs/README.md) | see there |

**Debugging:** F3 → *Trains*. `npx vitest run src/modules/gameplay/trains`: a day on every line, `F` at the door of every line in both directions at three moments of the stop (`boarding.test.ts`), and a ride with the real player in Rapier. A line that does not run says why in the console.
