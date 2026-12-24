# police-sedan

Patrol saloon of the invented make Lale, built on the saloon shape of the vehicle kit: white body, dark blue flank band with
"POLİS", red and blue light bar, strobes behind the grille, plate `34 A ....`.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: saloonShape, carDef, sirenBar, wallText"] --> I
  I --> D[VehicleDef: LOD 0-2, seats, wheels, siren police]
```

Debugging: `npm run -s shot -- model src/content/vehicles/police-sedan/index.ts --views front-right,back-left,right,front`.
