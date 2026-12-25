# touring-car — the family hatch that went racing

A front-wheel-drive touring car ("Hondar TCR", invented): five-door fastback, boxed arches, swan-neck wing, start number 7. 1265 kg, 250 kW.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["hatchShape + flankSculpt"] --> P[CarSpec]
  L["@kit livery.ts<br/>patch, doorNumber, label,<br/>lidNumber, banner, divePlanes"] --> P
  E["index.ts<br/>swan-neck wing mounts"] --> P
  P --> D --> V[VehicleDef]
```

- `livery.ts` of the kit paints on the metal: `patch` cuts an area at doors and wheel arches and uses the grid of the body, so that nothing dips into the sheet. Keep outlines off steep steps of `flankSculpt`.
- `coarse` on the big surfaces buys the triangles of the livery; the limit is 25 000.
- The neck of `rearWing({ strut: 'swan' })` in the kit crosses itself; `swanNecks` draws its own.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
