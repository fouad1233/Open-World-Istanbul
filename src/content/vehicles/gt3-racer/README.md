# gt3-racer — the wide GT with the wing

A front-engined GT3 ("Merkur GT3", invented): endless bonnet, cab over the rear axle, upright bars in a trapezoid grille, start number 61. 1285 kg, 405 kW.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["coupeShape + tune"] --> P[CarSpec]
  L["@kit livery.ts<br/>patch, doorNumber, label,<br/>lidNumber, banner, divePlanes"] --> P
  E["index.ts<br/>bonnet vents, side pipes"] --> P
  P --> D --> V[VehicleDef]
```

- `livery.ts` of the kit paints on the metal: `patch` cuts an area at doors and wheel arches and uses the grid of the body, so that nothing dips into the sheet. Keep outlines off steep steps of `flankSculpt`.
- `coarse` on the big surfaces buys the triangles of the livery; the limit is 25 000.
- Front and rear track fill 2.05 m; the waist may not go below 0.955 m at the doors: the cabin of the kit is 0.905 m wide on each side and would pierce them.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
