# toroslu-12 — the saloon with the falling tail

"Renar Toroslu", an invented make and model.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["classicShape + falling lines"] --> C[CarSpec] --> D
  B["bumper, indicators"] --> C
  D --> V[VehicleDef]
```

- Long front overhang (engine ahead of the axle, front drive), highest over the front seats, then roof, waistline and boot fall towards the tail. That fall is the car.
- `bumper` draws the thick plastic bumpers with the indicators in the front one.
- Parts and shapes: [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look at it: `npm run -s shot -- model src/content/vehicles/toroslu-12/index.ts`.
