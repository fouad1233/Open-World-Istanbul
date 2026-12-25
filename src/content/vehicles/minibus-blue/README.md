# minibus-blue — Kanat Mahalle M7

The light blue neighbourhood minibus: 6.9 x 2.25 m high one-box body, front door ahead of the wheel, twin rear wheels, route cards behind the windscreen and on the flanks. The route follows the seed.

```mermaid
flowchart LR
  S[seed] --> L[route]
  B["BoxBody + cabin (kit/vehicle)"] --> D[def: VehicleDef]
  L --> C["cards and lettering"] --> D
```

| File | What it holds |
| --- | --- |
| `vehicle.json` | name, class, price, traffic weight, colours, dimensions |
| `index.ts` | box body, cabin, route cards, lamps, plates |
| `minibus-blue.test.ts` | `checkVehicle`: wheels, seats, size and triangle budgets |

Debugging: `npm run -s shot -- model src/content/vehicles/minibus-blue/index.ts --views front-right,back-left,right,front --nohuman`; change the seed to see the other routes.
