# chopper — the long-forked V-twin

"Demir At Kartal 1600" (invented): 21 inch wire wheel far out on a fork raked 38 degrees, finned V-twin, two fishtail pipes,
ape hanger, peanut tank with flames, stepped seat and sissy bar.

```mermaid
flowchart LR
  F[FRAME] --> FR[front: fork, bar, lamp] & T[frameTubes]
  E[engine: two cylinders] --> P[pipes]
  B[bodywork: tank, flames, seat, fender]
  FR & T & P & B --> D[bikeDef] --> V[VehicleDef]
```

Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
