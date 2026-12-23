# egeli-sedan — compact family saloon

The most common car of the streets ("Tofan Egeli", invented): wide dotted grille with a chrome frame, swept lamps, a six-window glasshouse and a short high boot.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["saloonShape + spec"] --> D
  D --> V[VehicleDef]
```

- All numbers of the drawing are in `index.ts`; the parts are explained in [`src/kit/vehicle`](../../../kit/vehicle/README.md).
- LOD 0 sits at the 25 000 triangle limit: a new part must replace one.
- Look at it: `npm run -s shot -- model src/content/vehicles/egeli-sedan/index.ts`.
