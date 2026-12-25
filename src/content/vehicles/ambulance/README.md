# ambulance

High-roofed van of the invented maker Yıldız as a 112 ambulance: white with yellow flank and red stripe, mirrored "AMBULANS" on
the bonnet, blue light bar and strobes. Behind the partition lie a stretcher, cabinets, oxygen, drip and monitor; the tailgate
(node `boot`) is the loading door and the way in for the two rear seats.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: vanShape, carDef, sirenBar, carSeat"] --> I
  I --> P[compartment, stretcher, bonnetText, pulse]
  I --> D[VehicleDef: LOD 0-2, 4 seats, siren ambulance]
```

Debugging: `npm run -s shot -- model src/content/vehicles/ambulance/index.ts --views front-right,back-left,right,front`.
