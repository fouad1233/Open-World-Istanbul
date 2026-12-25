# cement-mixer

Three-axle concrete mixer: orange cab, white drum with spiral stripes on the node `drum` (spins about its own y axis, which lies along the tilted drum), hopper, folding chute, water tank and ladder.

Turn `drum` with `rotation.y`; nothing in the game does it yet.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: Lorry, lorryCab, chassis, slab, pod"] --> I
  I --> D[VehicleDef: LOD 0-2, seats, hull]
```

| File | Job |
| --- | --- |
| `index.ts` | drawing and data |
| `vehicle.json` | names, price, traffic weight, colours, size |

Debugging: `npm run -s shot -- model src/content/vehicles/cement-mixer/index.ts --views front-right,back-left,right,front`.
