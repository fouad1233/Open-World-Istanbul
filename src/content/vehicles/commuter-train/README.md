# commuter-train

Five cars of 22.5 m, pantographs on cars 2 and 4. All shapes come from [`kit/rail`](../../../kit/rail/README.md); this folder adds the texts and the physics.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[RailVehicleDef]
  K["kit/rail: commuterTrain()"] --> I
  D --> C["consist<br/>the cars one by one"] & O[doors] & B["build<br/>nodes car.1 … car.5"]
```

- `doors` of the definition lists every doorway: leaves, how far they slide, the box that blocks it while shut. Node names look like `car.1/door.r2.a`.
- Debugging: `npm run -s shot -- model src/content/vehicles/commuter-train/index.ts --views front-right --zoom 4`.
