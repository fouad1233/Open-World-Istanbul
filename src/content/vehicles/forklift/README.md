# forklift

Warehouse forklift: counterweight tail, overhead guard, mast with chains and forks on the node `forks` (lifts along y), front wheels drive, rear wheels steer.

Node `forks` is ready; nothing in the game lifts it yet.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: wheelPair, pod, slab, cushion"] --> I
  I --> D[VehicleDef: LOD 0-2, seats, hull]
```

| File | Job |
| --- | --- |
| `index.ts` | drawing and data |
| `vehicle.json` | names, price, traffic weight, colours, size |

Debugging: `npm run -s shot -- model src/content/vehicles/forklift/index.ts --views front-right,back-left,right,front`.
