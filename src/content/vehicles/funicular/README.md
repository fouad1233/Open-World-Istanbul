# funicular

The Kabataş–Taksim funicular: two coupled stepped cars, level once pitched up by `atan(0.22)`. The body and the rooms come from [`kit/rail`](../../../kit/rail/README.md); this folder adds line lettering, red pinstripe, roof ventilation, the texts and the physics.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[RailVehicleDef]
  K["kit/rail: kabatasCar()"] --> I
  D --> C["consist<br/>cars one by one"] & O["doors, seats,<br/>colliders"] & B["build<br/>one model"]
```

Debugging: `npm run -s shot -- model src/content/vehicles/funicular/index.ts --views front-right,right`.
