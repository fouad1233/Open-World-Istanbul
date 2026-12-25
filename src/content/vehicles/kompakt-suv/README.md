# kompakt-suv — simple compact SUV

"Dacar Dastar" (invented): tall blunt body, thick black arches and sills, roof rails, square tail lamps with four blocks, silver guards under the bumpers.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["suvShape + spec"] --> D
  D --> V[VehicleDef]
```

- All numbers of the drawing are in `index.ts`; the parts are explained in [`src/kit/vehicle`](../../../kit/vehicle/README.md).
- Four-wheel drive.
- Look at it: `npm run -s shot -- model src/content/vehicles/kompakt-suv/index.ts`.
