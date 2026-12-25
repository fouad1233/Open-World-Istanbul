# fantom — the palace on wheels

Limousine ("Royal Fantom", invented): a chrome temple front with a tulip on top, silver over a black flank with a golden coach line, handles that meet at the middle pillar, rear-hinged doors and stars in the roof lining.

```mermaid
flowchart LR
  S["saloonShape"] --> P
  T["temple, tulip, spear"] --> P
  H["rearHinged: turns the nodes of the rear doors"] --> P
  L["lamps, grilles, wheels, cabin"] --> P[spec]
  P --> D[carDef]
  J[vehicle.json] --> D --> V[VehicleDef]
```

- Numbers: 5.76 x 2.02 x 1.65 m, wheelbase 3.55 m, 2620 kg, 340 kW at the wheels, 250 km/h.
- Two tones: `paint` above, `paint-2` below `SPLIT`. `vehicle.paint(primary, secondary)` changes both.
- `rearHinged` puts `door.rl` and `door.rr` on a node at their rear edge that is turned by `rx = π`; the game opens them with the same angle as any door. In the viewer: `--nodes door.rl:3.14159:-1.1:0`.
- Everything else is described in [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look at it: `npm run -s shot -- model src/content/vehicles/fantom/index.ts`.
