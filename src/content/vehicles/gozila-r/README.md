# gozila-r — the square all-wheel coupé

Four round tail lamps, wide mouth with intercooler, two-storey wing ("Nishiki R34", invented).

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["coupeShape + spec"] --> D
  P["burnerRings, face, wing"] --> S
  D --> V[VehicleDef]
```

- Two lamps per side: the outer one is tail and brake light, the inner one has the indicator in its middle.
- `bootSill` lies above the lamps, so that they stay whole and on the body.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look: `npm run -s shot -- model src/content/vehicles/gozila-r/index.ts --views front-right,back-left`.
