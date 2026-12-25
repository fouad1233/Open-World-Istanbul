# high-speed-train

White four-car train with a turquoise line and a six-metre pointed nose. The body and the rooms come from [`kit/rail`](../../../kit/rail/README.md); this folder adds a turquoise blade over the nose and the train name, the texts and the physics.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[RailVehicleDef]
  K["kit/rail: highSpeedTrain()"] --> I
  D --> C["consist<br/>cars one by one"] & O["doors, seats,<br/>colliders"] & B["build<br/>one model"]
```

Debugging: `npm run -s shot -- model src/content/vehicles/high-speed-train/index.ts --views front-right,right`.
