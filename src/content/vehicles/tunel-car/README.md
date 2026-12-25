# tunel-car

The historic Tünel car (Karaköy–Beyoğlu), cream and claret, level once pitched up by `atan(0.13)`. The body and the rooms come from [`kit/rail`](../../../kit/rail/README.md); this folder adds raised brass lettering, mouldings and roof rails, the texts and the physics.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[RailVehicleDef]
  K["kit/rail: tunelCar()"] --> I
  D --> C["consist<br/>cars one by one"] & O["doors, seats,<br/>colliders"] & B["build<br/>one model"]
```

Debugging: `npm run -s shot -- model src/content/vehicles/tunel-car/index.ts --views front-right,right`.
