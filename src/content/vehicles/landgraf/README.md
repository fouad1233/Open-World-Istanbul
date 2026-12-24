# landgraf — the tall British SUV

Luxury SUV ("Landgraf Vog", invented): black pillars under a black roof, a deep smooth flank with one bright blade behind the front wheel, slim lamps and grille, upright tail lamps and a black band with the name.

```mermaid
flowchart LR
  S["suvShape"] --> P
  F["floatingRoof: film over the pillars"] --> P
  G["gill, name band"] --> P
  L["lamps, grilles, wheels, cabin"] --> P[spec]
  P --> D[carDef]
  J[vehicle.json] --> D --> V[VehicleDef]
```

- Numbers: 5.05 x 2.03 x 1.87 m, wheelbase 2.997 m, 2520 kg, 345 kW at the wheels, 250 km/h.
- `floatingRoof` lies 6 mm above the sheet metal; with a much wider grid than the sheet it would cut through it.
- The tail must stay as wide as it is: the cabin floor of the kit reaches to the tailgate and would stick out.
- Everything else is described in [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look at it: `npm run -s shot -- model src/content/vehicles/landgraf/index.ts`.
