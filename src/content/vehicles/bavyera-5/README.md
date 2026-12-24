# bavyera-5 — the fast business saloon

Dark blue sports saloon ("Bavyera 5", invented): two upright grilles side by side, hooks of light in the headlamps, L-shaped tail lamps, a black lip on the boot and a rear window line that turns forward at its foot.

```mermaid
flowchart LR
  S["saloonShape"] --> P
  H["hooks: daytime light"] --> P
  K["kink: foot of the last pillar"] --> P
  L["lamps, grilles, wheels, cabin"] --> P[spec]
  P --> D[carDef]
  J[vehicle.json] --> D --> V[VehicleDef]
```

- Numbers: 5.06 x 1.90 x 1.50 m, wheelbase 2.995 m, 1840 kg, 265 kW at the wheels, 250 km/h, eight gears, wider tyres behind.
- `kink` lies on the quarter pane as sheet metal; it must run counter-clockwise like every outline given to `skin`.
- Everything else is described in [`src/kit/vehicle`](../../../kit/vehicle/README.md). Look at it: `npm run -s shot -- model src/content/vehicles/bavyera-5/index.ts`.
