# street-sweeper

Small municipal sweeper: glazed cab over the front axle, rounded hopper, two side brooms on the nodes `brush.l`/`brush.r`, suction mouth, amber beacon.

Nodes `brush.*` spin about y; nothing in the game turns them yet.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: wheelPair, pod, slab"] --> I
  I --> D[VehicleDef: LOD 0-2, seats, hull]
```

| File | Job |
| --- | --- |
| `index.ts` | drawing and data |
| `vehicle.json` | names, price, traffic weight, colours, size |

Debugging: `npm run -s shot -- model src/content/vehicles/street-sweeper/index.ts --views front-right,back-left,right,front`.
