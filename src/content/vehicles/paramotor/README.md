# paramotor

Paratrike: the kit glider on three wheels with a caged pusher propeller. Flown by the **plane** controller. Liveries `sea`, `plum`.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/aircraft: paraglider()"] --> M[model.ts: frame, engine, cage, wheels] --> I
  D --> F[gameplay/aircraft flies it]
```

Nodes: `prop`, `prop.blur`, `wheel.nose/left/right`. The canopy stays spread when parked.
