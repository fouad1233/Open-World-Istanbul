# police-suv

Armoured four-by-four of the special unit on the SUV shape of the vehicle kit: dark navy, small thick windows, bars in front of
the windscreen, ram bar, side steps, raised air intake, roof rack with light bar and hatch, spare wheel on the tailgate.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: suvShape, carDef, roofRack, sirenBar, wheel"] --> I
  I --> P[ramBar, screenGuard, sides]
  I --> D[VehicleDef: LOD 0-2, siren police]
```

Debugging: `npm run -s shot -- model src/content/vehicles/police-suv/index.ts --views front-right,back-left,right,front`.
