# voltra-s — Voltra S

A smooth electric saloon (4.97 x 1.96 x 1.45 m, invented make): no grille, frameless doors, flush handles, a black
roof that runs into a liftback, turbine wheels and a cream interior. All-wheel drive, 500 kW, one gear.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  V["saloonShape, fastback"] --> S[spec] --> D
  E[emblem: V with a spark] --> S
  D --> R[VehicleDef]
```
