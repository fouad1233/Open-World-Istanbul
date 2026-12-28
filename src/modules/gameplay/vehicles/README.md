# vehicles — everything with a driver's seat

Service `vehicles` for all kinds: catalogue, models, bodies, seats, doors, lamps, damage. How a kind *moves* is decided by a controller that another module registers (`cars`, `boats`, `aircraft`, rails).

```mermaid
flowchart LR
  subgraph content
    J[vehicle.json, at start] --> C[catalogue.ts]
    I[index.ts, on demand] --> C
  end
  C --> S[system.ts<br/>spawn, modes, steps]
  I --> W[jobs/model.ts<br/>worker] --> M[models.ts<br/>once per vehicle and level] --> S
  S --> A[actor.ts<br/>one vehicle]
  A --- MO[motion.ts<br/>where it is drawn]
  A --- D[doors.ts] & F[water.ts]
  S --> CR[crew.ts + seats.ts<br/>in, out, theft, alarm]
  W --> SR[seat-room.ts<br/>free space round every seat] --> PO[posture.ts<br/>how this height sits here] --> SI[sitter.ts<br/>layer on the pose] --> CR
  S --> X[crashes.ts + damage.ts<br/>hits, people, explosion]
  K[controllers of other modules] -->|forces| A
  S --> V[view/<br/>levels, lamps, dents, smoke]
```

## The three modes

```mermaid
stateDiagram-v2
  parked --> dynamic: touched, pushed, driver gets in
  dynamic --> parked: nobody at the wheel and asleep
  kinematic --> dynamic: something is about to hit it (takeover.ts)
  dynamic --> kinematic: traffic sets it again
```

- `parked`: a sleeping body. Costs one question per step ("still asleep?").
- `kinematic`: `place(point on the road, yaw, velocity)` once per frame or per step. Slope, body roll, leaning, front wheels and engine speed follow from the path. In a step the picture is interpolated, in a frame it is drawn as placed.
- `dynamic`: the controller of its kind pushes the body.
- The rules other modules rely on stand in [`src/contracts/ext/vehicles.ts`](../../../contracts/ext/vehicles.ts).

## Files

| File | What |
| --- | --- |
| `system.ts` | The service: owns all vehicles, runs the modes, fire and wrecks |
| `bring.ts` | F3 panel, `bring: taxi`: puts a vehicle in front of the player, boats on the nearest water |
| `actor.ts` | `Vehicle` itself: state, lamps switch, seats and doors by name |
| `catalogue.ts` | Folder scan, checks a definition before it can do harm, list of broken ones |
| `models.ts`, `model-parts.ts`, `jobs/` | Builds levels in a worker; takes the lamps out, splits the glass off, melts far levels into one piece |
| `body.ts` | Collider, mass, putting wheels on sloping ground |
| `motion.ts`, `quat.ts` | Interpolation, and plausible movement for vehicles that are led. Their wheels stand on the ground of `world` near the given height (`onGround`), whatever the line of the driver says: a lane knows only the height of the middle of its road |
| `bed.ts` | The ground under four wheels, on the right storey |
| `takeover.ts` | Is this led car about to be hit? |
| `crew.ts`, `seats.ts` | Who sits where, free place to get out, theft, broken window, alarm |
| `seat-room.ts` | In the worker: height of the roof, floor, dashboard, doors and steering wheel round every seat, measured in the finished model |
| `posture.ts` | From that and the height of a person: recline, slide, bend, where feet and hands go. Never scales anybody |
| `sitter.ts` | Lays the posture and the lean of the vehicle on the pose of people close by; those far away only sit lower |
| `crashes.ts`, `damage.ts` | Contacts to damage, running people over, thrown riders, explosion |
| `doors.ts`, `lamps.ts`, `water.ts` | Hinges, which lamp shines, floating and sinking |
| `view/` | Everything drawn, see its README |
| `yard.ts` | Test world with the real physics and cars; `boarding.test.ts` sends the real player through both doors of every vehicle of the game; `people: true` adds the real people |

## Numbers

Health 1000: smokes below 400, burns below 150, eight seconds later it explodes. A wall costs about 230 at 50 km/h and 730 at 100 km/h. 45 km/h is deadly for a person.

Main thread for 25 led, 6 driven and 29 parked vehicles: 0.35–0.8 ms in the median (Node, a 4-core machine that was busy all the time), with the scene graph of 33 near and 27 middle ones no more than without; the work of the renderer is not in it. A third of it are the 48 suspension rays. One driven car costs about 0.05 ms, one parked nothing measurable.

## Traps

- Everything that hangs on a vehicle needs its place *of this picture*, and the engine modules (`characters`, `lights`) take theirs before our `lateUpdate`. So people on seats go through
  `handle.ride` (`crew.ts`), for player, drivers and passengers alike, and lamps through `Stage.carry`. `seated.test.ts` measures both with uneven pictures in what the graphics card gets: hips stay within 3 mm.
- `characters` has no `CharacterHandle.tilt`. Close by `sitter.ts` leans the figure with `adjust`; a figure of the crowd (over 14 m away) stays upright, `seatPoint(..., stiff)` keeps its hips on the seat and `drop` its head under the roof.
- A new vehicle needs no numbers for its people: `seats.test.ts` puts 1.92 m and 1.76 m with a cap on every seat and measures against the triangles. `SEAT_TABLE=/tmp/seats.txt npx vitest run src/modules/gameplay/vehicles/seats.test.ts` writes the table, worst first; `dev/driver.ts` shows vehicles with their driver.
- The sea has a level but no shore: `water.ts` only works where `world.isWater` says so and never for a body that is `underground`, or cars in the Bosphorus tunnel would drown.
- A lamp in the `lights` service is far weaker than a real one (see `BEAM` in `view/beams.ts`): the exposure opens at night and turns anything stronger into a white patch.
- `place(position, yaw, velocity)` takes arrays `[x, y, z]`, as everywhere in the contract, not `{ x, y, z }`.

## Debugging

F3 → *Vehicles*: how many in which mode, milliseconds, levels of detail, broken definitions; buttons to repair, burn and blow up the nearest one. A vehicle that does not appear is listed under "out of order" with a warning in the console. One that stands still although it should drive has no controller: is the module of its kind loaded (`?only=`)?

**What traffic may not do.** A led car becomes a real one only for the player or a hit above 2.5 m/s, and only with ground under it in physics; a parked one that is merely brushed stays asleep; without the player at speed no bump takes a car below the point where it burns. A real car whose tile is not loaded waits in its place.
