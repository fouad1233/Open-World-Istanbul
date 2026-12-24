# avant-rs — the estate car that overtakes sports cars

Very fast estate ("Audax RS Avant", invented) in flat grey: one black mesh mouth, tall side intakes, swollen wheel arches, black rails, lamps joined by a band, two oval pipes and a diffuser.

```mermaid
flowchart LR
  S["wagonShape"] --> P
  A["blades, chinLip, diffuser"] --> P
  F["pillarFilm: black pillar behind the doors"] --> P
  L["lamps, grilles, wheels, cabin"] --> P[spec]
  P --> D[carDef]
  J[vehicle.json] --> D --> V[VehicleDef]
```

- Numbers: 5.00 x 1.96 x 1.47 m, wheelbase 2.93 m, 2150 kg, 400 kW at the wheels, 305 km/h, eight gears, all wheels driven.
- Everything else is described in [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look at it: `npm run -s shot -- model src/content/vehicles/avant-rs/index.ts`.
