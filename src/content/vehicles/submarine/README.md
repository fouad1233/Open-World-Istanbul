# submarine

A pocket submarine for two, 8.6 m, only for fun: yellow hull, glass nose with the cockpit inside, brass portholes, conning tower with a periscope that turns, ringed screw and a rubber duck. It stays on the surface: no module dives yet.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  B[body.ts<br/>hull, bubble, tower, fittings] --> I
  K[kit/boat parts] --> B
```

- Nodes `propeller` and `radar` for the periscope, which the `boats` module spins while the engine runs.
- Debugging: `npm run -s shot -- model src/content/vehicles/submarine/index.ts --views front-right,back-left,right,front`.
