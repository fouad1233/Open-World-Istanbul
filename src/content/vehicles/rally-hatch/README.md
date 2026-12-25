# rally-hatch — the gravel car

A short three-door with four-wheel drive ("Toyama Yıldız WRC", invented): roof scoop, lamp pod, two-storey wing, long red mud flaps, start number 18. Soft springs with 27 cm of travel.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["hatchShape + flankSculpt"] --> P[CarSpec]
  L["@kit livery.ts<br/>patch, doorNumber, label,<br/>lidNumber, banner, divePlanes"] --> P
  E["index.ts<br/>roof scoop, lamp pod,<br/>wing, gravel gear"] --> P
  P --> D --> V[VehicleDef]
```

- `livery.ts` of the kit paints on the metal: `patch` cuts an area at doors and wheel arches and uses the grid of the body, so that nothing dips into the sheet. Keep outlines off steep steps of `flankSculpt`.
- `coarse` on the big surfaces buys the triangles of the livery; the limit is 25 000.
- The lamp pod swings with the bonnet and the wing with the tailgate; far away, where nothing opens, `extra` draws them.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
