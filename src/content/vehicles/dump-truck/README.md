# dump-truck

Three-axle spoil lorry of the city: tall cab, ribbed steel tipper with gravel on the node `tipper` (tips about x at its rear hinge), hydraulic ram, the number painted huge on both flanks.

Node `tipper` is ready; nothing in the game moves it yet.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: Lorry, lorryCab, chassis, tipper"] --> I
  I --> D[VehicleDef: LOD 0-2, seats, hull]
```

| File | Job |
| --- | --- |
| `index.ts` | drawing and data |
| `vehicle.json` | names, price, traffic weight, colours, size |

Debugging: `npm run -s shot -- model src/content/vehicles/dump-truck/index.ts --views front-right,back-left,right,front`.
