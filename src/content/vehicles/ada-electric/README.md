# ada-electric — Kanat Ada Volt 6

The electric cart of the Princes' Islands, 3.34 x 1.38 x 2.02 m: open sides, canopy on six posts, three benches, the last looking back. `SeatDef` cannot say which way a passenger looks, so that bench is scenery and the cart seats four. About 7.5 K triangles: less than the car minimum of the checker, so the test passes its own limits.

```mermaid
flowchart LR
  B["body, guards"] --> D[def: VehicleDef]
  C["canopy, posts, screen"] --> D
  S["benches, steering"] --> D
  W["wheelPair x2"] --> D
```

| File | What it holds |
| --- | --- |
| `vehicle.json` | name, class, price, traffic weight, colours, dimensions |
| `index.ts` | chassis, guards, lamps, canopy, benches, plates |
| `ada-electric.test.ts` | `checkVehicle`: wheels, seats, size and triangle budgets |

Debugging: `npm run -s shot -- model src/content/vehicles/ada-electric/index.ts --views front-right,back-left,right,front --nohuman`; all shapes are in `index.ts`; the kit supplies only wheels, cushions, lettering and plates.
