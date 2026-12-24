# police-bike

Police touring motorcycle of the invented maker Anka on the motorcycle of the vehicle kit: frame-mounted fairing with tall
screen and "POLİS", boxer heads with crash bars, two side cases, top box, blue and red lamps front and on poles behind.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: motorcycle, motorcycleFrame, pod, bikeDef"] --> I
  I --> P[fairing, boxer, luggage]
  I --> D[VehicleDef: LOD 0-2, rider, siren police]
```

Debugging: `npm run -s shot -- model src/content/vehicles/police-bike/index.ts --views front-right,back-left,right,front`.
