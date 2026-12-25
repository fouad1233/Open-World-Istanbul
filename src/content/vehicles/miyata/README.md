# miyata — the small roadster

Pop-up lamps, a smiling mouth and no roof ("Mazura Miyata", invented).

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["roadsterShape + spec"] --> D
  P["popUpLamps, softTop"] --> S
  D --> V[VehicleDef]
```

- The pop-up lamps are always up: they carry the light. The lamps in the bumper hold indicator and position light.
- The pods stand on the fixed body beside the bonnet; `bonnetWidth` must stay narrower than their inner edge (0.37 m).
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look: `npm run -s shot -- model src/content/vehicles/miyata/index.ts --views front-right,back-left`.
