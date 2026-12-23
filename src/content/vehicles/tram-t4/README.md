# tram-t4

The high-floor light rail of line T4: two articulated units coupled, four half units of 14.8 m. Floor 1 m above the rail, so it stops at raised platforms.
Built with `railCar` of [`kit/rail`](../../../kit/rail/README.md).

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts: pair] --> D[RailVehicleDef]
  C["car.ts: halfUnit<br/>cab, saloon, bogies, steps"] --> I
  K[kit/rail] --> C
  D --> N["nodes car.1 … car.4<br/>doors car.N/door.r1.a"]
```

| File | What |
| --- | --- |
| `index.ts` | couples the pair and sets the physics |
| `car.ts` | one half unit, with or without the pantograph |

Debugging: `npm run -s shot -- model src/content/vehicles/tram-t4/index.ts --views front-right,right`.
