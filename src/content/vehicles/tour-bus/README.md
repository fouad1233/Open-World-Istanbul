# tour-bus — Kanat Seyran Açık

Red open-top sightseeing double-decker, 10.6 x 2.5 x 3.7 m. The box body ends at the upper floor; parapets, rail, wind shield, skyline silhouette and 36 open-air seats stand on it. The stairs are only hinted (guard rail and hole): nobody can walk up.

```mermaid
flowchart LR
  B["BoxBody (lower deck)"] --> D[def: VehicleDef]
  P["parapet, rail, skyline"] --> D
  U["upper deck seats"] --> D
  H["box hull + parapet hull"] --> D
```

| File | What it holds |
| --- | --- |
| `vehicle.json` | name, class, price, traffic weight, colours, dimensions |
| `index.ts` | lower box body, parapet, upper deck, extra hull, seats |
| `tour-bus.test.ts` | `checkVehicle`: wheels, seats, size and triangle budgets |

Debugging: `npm run -s shot -- model src/content/vehicles/tour-bus/index.ts --views front-right,back-left,right,front --nohuman`; upper deck passengers board through the front door.
