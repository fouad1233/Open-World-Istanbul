# drift-silva — the coupé that goes sideways

A late-nineties coupé dropped by 8 cm ("Nishiki Silva", invented): bolted-on arches, deep-dish wheels in two colours, open intercooler, big wing. `drift: 0.95`, 52 degrees of steering lock and rear drive make it slide and smoke at will.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["coupeShape + tune"] --> P[CarSpec]
  L["@kit livery.ts<br/>patch, doorNumber, label,<br/>lidNumber, banner, divePlanes"] --> P
  E["index.ts<br/>intercooler, rivets, exhaust"] --> P
  P --> D --> V[VehicleDef]
```

- `livery.ts` of the kit paints on the metal: `patch` cuts an area at doors and wheel arches and uses the grid of the body, so that nothing dips into the sheet. Keep outlines off steep steps of `flankSculpt`.
- `coarse` on the big surfaces buys the triangles of the livery; the limit is 25 000.
- `tuck` is negative: the tyres stand flush with the arches.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
