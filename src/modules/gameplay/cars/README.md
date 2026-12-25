# cars — everything on wheels

Controller for the kinds `car`, `bike`, `bicycle` and `tracked` of the `vehicles` service. It feels like an arcade game and calculates like a simulation: the forces are real, small helpers keep mistakes harmless.

```mermaid
flowchart LR
  P[pedals, steering wheel] --> C[controller.ts]
  C --> D[drivetrain.ts<br/>torque, gears, clutch]
  C --> S[steering.ts<br/>speed-dependent lock, counter-steer]
  C --> W[wheel.ts<br/>rays, spring, static friction]
  W --> G[surfaces.ts<br/>grip, bumps, dust]
  D & S & W --> T[tyre.ts<br/>slip along and across share one grip]
  T --> F[frame.ts<br/>collects forces] --> B[(Rapier body)]
  X[spec.ts<br/>from the definition] --> C
  C --> E[effects.ts<br/>marks, smoke, dust, spray]
  C -.balance.-> K1[car-controller.ts] & K2[bike-controller.ts] & K3[tracked-controller.ts]
```

One step per vehicle: read body → pedals and gearbox → rays → springs → tyres → air → balance → one impulse and one torque. No objects are created. A standing car dozes after 0.4 s and costs nearly nothing.

| File | What |
| --- | --- |
| `spec.ts` | Numbers derived from the definition. The final drive is chosen so that best power falls on `topSpeedKmh`, the drag so that this speed is reached |
| `drivetrain.ts` | Torque curves by engine character, automatic gearbox (0.12 to 0.28 s without drive at a change), stepless drives for electric cars, scooters and legs |
| `tyre.ts` | One wheel for one step, solved implicitly: it can neither overshoot nor tremble at a standstill |
| `wheel.ts` | Suspension ray, a second one ahead that rolls the wheel over kerbs, bump stop, holding on slopes |
| `controller.ts` | What all have in common, with traction help, hidden ABS and handbrake |
| `car-controller.ts` | Stability, catching slides, turning in the air |
| `bike-controller.ts` | Leaning, wheelies and stoppies with a limit, kickstand |
| `tracked-controller.ts` | Turns on the spot |
| `fleet.test.ts` | Every wheeled vehicle in `src/content/vehicles` on the track; prints a table with `npx vitest run src/modules/gameplay/cars/fleet.test.ts --silent=false` |
| `rig.ts` | Test track in Node with a taxi, super car, bus, scooter, motorcycle, bicycle and bulldozer |

## How to make a vehicle feel different

`grip` corner speed · `drift` how much is left when it slides and how willingly it does · `suspension.hz` 1.2 = bus, 1.5 = family car, 2.4 = super car · `centreOfMass` y = body roll, z = understeer (−) or oversteer (+) · `gears` closer = sportier.

## Measured on the rig

| | taxi | super car | bus | scooter | motorcycle |
| --- | --- | --- | --- | --- | --- |
| kW / t | 55 | 336 | 16 | 45 | 347 |
| 0–50 / 0–100 km/h | 4.0 / 11.0 s | – / 3.3 s | 8.8 s / – | 3.5 s / – | – / 3.6 s |
| top / wanted km/h | 177 / 178 | 334 / 335 | 95 / 95 | 95 / 95 | 254 / 255 |
| 100–0 km/h (bus, scooter 86–0) | 42 m | 27 m | 40 m | 37 m | 45 m |
| turning circle | 8.2 m | 8.3 m | 13.6 m | | |
| lean at full lock, 60 km/h | 2.8° | 1.0° | 3.2° | | |

`cars.test.ts` keeps these within limits, together with 25 % slopes, 13 cm kerbs, stairs, slides and the time step.

## Debugging

F3 → *Cars*: surface and slip of every tyre of the last car (`a0.3` = asphalt, 30 % of its grip used). A car that creeps on a slope: see `GRAVITY_SHARE` in `controller.ts`. A car that lies on its belly: `wheels[].position` must be the hub, y = radius.
