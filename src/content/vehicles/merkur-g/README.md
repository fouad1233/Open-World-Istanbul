# merkur-g — the box on wheels

Off-roader ("Merkur G", invented) in matt black: flat panes, round lamps, indicators on the wings, visible door hinges, side pipes, flares and bumpers as separate blocks, spare wheel in a steel ring.

```mermaid
flowchart LR
  S["suvShape with flat curves"] --> P
  B["blocks: bumpers, flares, sills, plates"] --> P
  H["hardware, eyes, spare"] --> P
  L["lamps, grilles, wheels, cabin"] --> P[spec]
  P --> D[carDef]
  J[vehicle.json] --> D --> V[VehicleDef]
```

- Numbers: 4.86 m with the spare wheel (4.50 m body), 1.93 x 1.97 m, wheelbase 2.89 m, 2560 kg, 385 kW at the wheels, 220 km/h.
- The number plates belong to the bumper blocks, so the kit's own plates are off and `blocks` draws both from one number.
- Everything else is described in [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look at it: `npm run -s shot -- model src/content/vehicles/merkur-g/index.ts`.
