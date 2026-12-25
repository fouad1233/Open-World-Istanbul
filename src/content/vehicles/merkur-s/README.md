# merkur-s — the black chauffeur saloon

Long-wheelbase saloon ("Merkur S", invented): tall chrome grille with three blades, slim lamps with an eyebrow of light, wedge tail lamps, chrome around the glass, flush handles and an office on the back seat.

```mermaid
flowchart LR
  S["saloonShape"] --> P
  O["rearOffice: screens, armrest"] --> P
  M["mascot: crescent on the bonnet"] --> P
  L["lamps, grilles, wheels, cabin"] --> P[spec]
  P --> D[carDef]
  J[vehicle.json] --> D --> V[VehicleDef]
```

- Numbers: 5.29 x 1.95 x 1.50 m, wheelbase 3.20 m, 2130 kg, 285 kW at the wheels, 250 km/h, nine gears, all wheels driven.
- The exhaust mouths are drawn into the bumper as framed closed grilles; the anchors for the smoke come from the `hidden` exhaust.
- Everything else is described in [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look at it: `npm run -s shot -- model src/content/vehicles/merkur-s/index.ts`.
