# steam-locomotive

Black eight-coupled locomotive with tender. `axle.1`–`axle.5` turn, `rods.r` and `rods.l` move on a 0.3 m circle. The body and the rooms come from [`kit/rail`](../../../kit/rail/README.md); this folder adds bell, whistle, name plates, pilot, the texts and the physics.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[RailVehicleDef]
  K["kit/rail: steamLocomotive()"] --> I
  D --> C["consist<br/>cars one by one"] & O["doors, seats,<br/>colliders"] & B["build<br/>one model"]
```

Debugging: `npm run -s shot -- model src/content/vehicles/steam-locomotive/index.ts --views front-right,right`.
