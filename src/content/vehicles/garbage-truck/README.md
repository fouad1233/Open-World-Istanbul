# garbage-truck

Municipal refuse lorry: white cab on the lorry kit, green press body with its open hopper, service lettering, shovel and broom, two standing steps for the workers (seats `step.l`, `step.r`, pose `stand`), bin lifter, chevrons and amber beacons.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: Lorry, lorryCab, chassis, garbageBody"] --> I
  I --> D[VehicleDef: LOD 0-2, seats, hull]
```

| File | Job |
| --- | --- |
| `index.ts` | drawing and data |
| `vehicle.json` | names, price, traffic weight, colours, size |

Debugging: `npm run -s shot -- model src/content/vehicles/garbage-truck/index.ts --views front-right,back-left,right,front`.
