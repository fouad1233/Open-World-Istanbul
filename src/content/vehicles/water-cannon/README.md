# water-cannon

Armoured riot truck (TOMA) of the invented maker Demirhan: one faceted box body in white and blue on three axles, meshed sloped
windscreen, ram blade, light bar, two water monitors on the roof. `turret` / `turret.rear` turn about y, their children
`cannon` / `cannon.rear` elevate about x. Nothing in the game moves or fires them yet.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: BoxBody, boxBody, axleWheels, tailBar"] --> I
  I --> P[monitor, screenGuard, blade, fittings, interior]
  I --> D[VehicleDef: LOD 0-2, 4 seats, siren police]
```

Debugging: `npm run -s shot -- model src/content/vehicles/water-cannon/index.ts --views front-right,back-left,right,front`.
