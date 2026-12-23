# voltra-truck — the folded steel pickup

"Voltra Kaya" (invented). Real measure: 5.68 x 2.03 x 1.79 m, wheelbase 3.64 m, 3100 kg, 600 kW, one gear.

```mermaid
flowchart LR
  H["sheet.ts<br/>planes, plate()"] --> B["body.ts<br/>steel, glass, plastic"]
  H --> I["interior.ts"]
  W["kit: wheel, calliper"] --> X[index.ts]
  B & I --> X
  J[vehicle.json] --> X --> V[VehicleDef]
```

- No kit body: `sheet.ts` describes four planes per side (`fold`, `ridge`, `side`, `top`) and `plate` puts a flat sheet with turned-in edges on them. Doors, windows and panels share these functions, so they always meet.
- The steel is bare: the paint colour of the player changes nothing.
- `boot` hangs on `hinge.boot` that looks backwards, so the lid motion of the game folds the tailgate down.
- About 8 K triangles are enough for flat plates; the test therefore only sets upper limits.
- Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
