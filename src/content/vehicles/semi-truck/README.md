# semi-truck

Articulated lorry in one rigid body: cab-over tractor with deflector, fifth wheel and tanks, curtain trailer on three axles. The middle trailer axle is the physics axle (`wheel.r*`), the other two are drawn still.

One rigid body: the trailer does not fold in bends. In the physics the trailer axle also drives, or it could not start on a hill.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: Lorry, lorryCab, wheelPair, tailBar"] --> I
  I --> D[VehicleDef: LOD 0-2, seats, hull]
```

| File | Job |
| --- | --- |
| `index.ts` | drawing and data |
| `vehicle.json` | names, price, traffic weight, colours, size |

Debugging: `npm run -s shot -- model src/content/vehicles/semi-truck/index.ts --views front-right,back-left,right,front`.
