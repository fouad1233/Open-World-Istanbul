# supreme-mk4 — the round coupé of the nineties

Three lenses behind each drop-shaped lamp, round tail lamps, a hoop of a wing ("Toyama Supreme", invented).

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["coupeShape + spec"] --> D
  P["hoop, cooler, ribbons"] --> S
  D --> V[VehicleDef]
```

- `hoop` sweeps one wing section along an arch, from lid to lid; it swings with the tailgate.
- The ribbon on the flank is our own drawing; it is cut at the door by `p.flank`.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look: `npm run -s shot -- model src/content/vehicles/supreme-mk4/index.ts --views front-right,back-left`.
