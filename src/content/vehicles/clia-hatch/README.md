# clia-hatch — small hatchback

"Renar Klia" (invented): swelling flanks, black face panel with a roundel, rear door handles hidden in the pillar, black strip low on the doors.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["hatchShape + spec"] --> D
  D --> V[VehicleDef]
```

- All numbers of the drawing are in `index.ts`; the parts are explained in [`src/kit/vehicle`](../../../kit/vehicle/README.md).
- The front handles are drawn in `doorExtra`, so that the rear doors have none.
- Look at it: `npm run -s shot -- model src/content/vehicles/clia-hatch/index.ts`.
