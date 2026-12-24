# tow-truck

Flatbed recovery lorry: yellow cab, level deck with rails on the node `ramp` (tilts about x), winch drum on the node `winch`, lamp frame with light bar behind the cab, toolboxes and a wheel lift at the tail.

Nodes `ramp` and `winch` are ready; nothing in the game moves them yet.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: Lorry, lorryCab, chassis, sirenBar"] --> I
  I --> D[VehicleDef: LOD 0-2, seats, hull]
```

| File | Job |
| --- | --- |
| `index.ts` | drawing and data |
| `vehicle.json` | names, price, traffic weight, colours, size |

Debugging: `npm run -s shot -- model src/content/vehicles/tow-truck/index.ts --views front-right,back-left,right,front`.
