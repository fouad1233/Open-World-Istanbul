# mikro-ev — tiny electric two-seater

"Şarjör Mini" (invented): 2.4 m long, nose and tail drawn alike, tall glass, black roof, steel wheels and orange accents. Electric, 45 km/h.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["suvShape + spec"] --> D
  D --> V[VehicleDef]
```

- All numbers of the drawing are in `index.ts`; the parts are explained in [`src/kit/vehicle`](../../../kit/vehicle/README.md).
- One door per side and one row; every line of the shape is overridden because the car is so short.
- Look at it: `npm run -s shot -- model src/content/vehicles/mikro-ev/index.ts`.
