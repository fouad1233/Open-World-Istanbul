# tram-nostalgic

One car on two axles, 8.7 m; `crank.front`, `crank.rear`, `axle.1`, `axle.2` turn. All shapes come from [`kit/rail`](../../../kit/rail/README.md); this folder adds the texts and the physics.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[RailVehicleDef]
  K["kit/rail: nostalgicTram()"] --> I
  D --> C["consist<br/>the cars one by one"] & O[doors] & B["build<br/>nodes root"]
```

- The platforms are open, there are no door nodes. The driver stands.
- Debugging: `npm run -s shot -- model src/content/vehicles/tram-nostalgic/index.ts --views front-right --zoom 4`.
