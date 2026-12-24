# le-mans — the 24-hour prototype

A closed prototype ("Porto 963 LM", invented): wheel boxes higher than the deck, a narrow bubble, shark fin, wing over the whole width, four light bars on each side. 1030 kg, 500 kW, 338 km/h.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  S["supercarShape + deckSculpt<br/>wheel boxes, bubble"] --> P[CarSpec]
  L["decals.ts<br/>livery"] --> P
  E["index.ts<br/>light bars, fin, wing, louvres,<br/>mirrors, own interior"] --> P
  P --> D --> V[VehicleDef: one seat]
```

- The bubble is narrower than the body (`cabin.seat` 0.36). The doors and the cabin of the kit are made for full-width glass and would pierce the deck, so the doors are only drawn as seams (nothing swings) and `bubble` builds a small interior for the driver alone.
- `deckSculpt` must keep the deck above the wheel tubs (x = 0.54 m, up to y = 0.72 m), otherwise a black edge shows beside the louvres.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
