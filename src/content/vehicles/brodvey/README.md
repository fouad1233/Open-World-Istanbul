# brodvey — angular saloon of the nineties

"Renar Brodvey" (invented): three ruled boxes, rectangular lamps and ribbed tail lamps, deep plastic bumpers, a rubbing strip and wheel covers.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["classicShape + spec"] --> D
  D --> V[VehicleDef]
```

- All numbers of the drawing are in `index.ts`; the parts are explained in [`src/kit/vehicle`](../../../kit/vehicle/README.md).
- Old car: softer springs and less grip than the modern ones.
- Look at it: `npm run -s shot -- model src/content/vehicles/brodvey/index.ts`.
