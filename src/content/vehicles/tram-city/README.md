# tram-city

Five sections, 29.7 m; sections 2 and 4 hang between their neighbours. All shapes come from [`kit/rail`](../../../kit/rail/README.md); this folder adds the texts and the physics.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[RailVehicleDef]
  K["kit/rail: cityTram()"] --> I
  D --> C["consist<br/>the cars one by one"] & O[doors] & B["build<br/>nodes car.1 … car.5"]
```

- `doors` of the definition lists every doorway: leaves, how far they slide, the box that blocks it while shut. Node names look like `car.1/door.r2.a`.
- Debugging: `npm run -s shot -- model src/content/vehicles/tram-city/index.ts --views front-right --zoom 4`.
