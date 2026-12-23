# metro-m4

Asian side metro of line M4, four cars with passages open from end to end. The body and the rooms come from [`kit/rail`](../../../kit/rail/README.md); this folder adds a pink hood over the cab roof and the `M4` badge, the texts and the physics.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[RailVehicleDef]
  K["kit/rail: metroTrain()"] --> I
  D --> C["consist<br/>cars one by one"] & O["doors, seats,<br/>colliders"] & B["build<br/>one model"]
```

Debugging: `npm run -s shot -- model src/content/vehicles/metro-m4/index.ts --views front-right,right`.
