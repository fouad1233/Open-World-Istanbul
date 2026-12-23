# taxi — the yellow Istanbul taxi

A plain mid-size saloon ("Lale Ekip 1.3", invented) with a roof sign, wheel covers and its number on the front doors.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["saloonShape + spec(seed)"] --> D
  N["PLATES by seed"] --> S & D
  D --> V[VehicleDef]
```

- The plate and the text on the doors come from the same seed, so they always match. Taxi plates have a `T` behind the city code.
- The sign is a `taxiSign` on `onRoof`; it glows at night by itself.
- Everything else is described in [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look at it: `npm run -s shot -- model src/content/vehicles/taxi/index.ts`.
