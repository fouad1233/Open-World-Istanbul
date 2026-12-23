# cable-car

Cabin for eight for the Eyüp and Maçka lines. The floor is at 0.12 m, the rope runs through the anchor `grip` at 4.35 m. The body and the rooms come from [`kit/rail`](../../../kit/rail/README.md); this folder adds line sign, handles, skids and the `seat.driver` anchor the game needs, the texts and the physics.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[RailVehicleDef]
  K["kit/rail: cableCabin()"] --> I
  D --> C["consist<br/>cars one by one"] & O["doors, seats,<br/>colliders"] & B["build<br/>one model"]
```

Debugging: `npm run -s shot -- model src/content/vehicles/cable-car/index.ts --views front-right,right`.
