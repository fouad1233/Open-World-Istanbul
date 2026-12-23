# metro-m2

Four cars of 21.8 m, passages open from end to end. All shapes come from [`kit/rail`](../../../kit/rail/README.md); this folder adds the texts and the physics.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[RailVehicleDef]
  K["kit/rail: metroTrain()"] --> I
  D --> C["consist<br/>the cars one by one"] & O[doors] & B["build<br/>nodes car.1 … car.4"]
```

- `doors` of the definition lists every doorway: leaves, how far they slide, the box that blocks it while shut. Node names look like `car.1/door.r2.a`.
- Debugging: `npm run -s shot -- model src/content/vehicles/metro-m2/index.ts --views front-right --zoom 4`.
