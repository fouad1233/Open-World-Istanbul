# ettore-w16 — the hyper car in two blues

"Ettore W16" (invented). Real measure: 4.54 x 2.04 x 1.21 m, wheelbase 2.71 m, 1995 kg, 1500 hp, 420 km/h.

```mermaid
flowchart LR
  S["supercarShape + spec"] --> D[carDef]
  C["cLine, keel"] --> S
  J[vehicle.json] --> D --> T["two-tone.ts<br/>cuts paint along the C"] --> V[VehicleDef]
```

- `twoTone` wraps `b.mesh` while the car is drawn: painted triangles are cut along the C-line, those behind it wear a deep shade of the same paint. Any colour of the player works.
- The horseshoe is an ordinary grille with a chrome frame, the C a bead on wall and glass.
- A strip that vanishes dives under a curved shoulder: give `densify` a smaller step.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
