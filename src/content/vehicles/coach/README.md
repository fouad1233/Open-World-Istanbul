# coach — Neopan Seyyah L (Neopan Turizm)

Intercity coach, 13.9 x 2.55 x 3.9 m, two axles at the back (the last one trails), high window band over the luggage holds, mirrors hanging on feelers from the roof, the trip in the destination sign. Invented company. About 27 K triangles at LOD 0.

```mermaid
flowchart LR
  B["BoxBody, 3 axles"] --> D[def: VehicleDef]
  C["cabin, 10 rows"] --> D
  L["livery: blades, lettering, hatches"] --> D
  M["roof mirrors"] --> D
```

| File | What it holds |
| --- | --- |
| `vehicle.json` | name, class, price, traffic weight, colours, dimensions |
| `index.ts` | box body, cabin, livery, mirrors, destination |
| `coach.test.ts` | `checkVehicle`: wheels, seats, size and triangle budgets |

Debugging: `npm run -s shot -- model src/content/vehicles/coach/index.ts --views front-right,back-left,right,front --nohuman`; the livery decals must stay above the wheel arches.
