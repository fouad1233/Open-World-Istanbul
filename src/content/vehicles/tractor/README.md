# tractor

Red farm tractor: round headlamps, lugged tyres, open platform with roll bar and canvas sunshade, upright exhaust, front weights, drawbar.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: wheel, pod, slab, cushion"] --> I
  I --> D[VehicleDef: LOD 0-2, seats, hull]
```

| File | Job |
| --- | --- |
| `index.ts` | drawing and data |
| `vehicle.json` | names, price, traffic weight, colours, size |

Debugging: `npm run -s shot -- model src/content/vehicles/tractor/index.ts --views front-right,back-left,right,front`.
