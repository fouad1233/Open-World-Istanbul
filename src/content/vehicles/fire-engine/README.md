# fire-engine

Turntable ladder lorry of the fire brigade on the lorry kit: red cab with "İTFAİYE", equipment body with aluminium roller
shutters, stabilisers, turntable at the rear and a three-part ladder with a rescue cage lying over the cab.
Nodes: `turret` turns (y), `ladder` rises (x), `ladder.2` and `ladder.3` slide towards -z. Nothing in the game moves them yet.

```mermaid
flowchart LR
  V[vehicle.json] --> I[index.ts]
  K["@kit/vehicle: Lorry, lorryCab, chassis, sirenBar"] --> I
  L["ladder.ts: turntable, ladder sections, cage"] --> I
  I --> D[VehicleDef: LOD 0-2, 2 seats, siren fire]
```

| File | Job |
| --- | --- |
| `index.ts` | cab, body, data |
| `ladder.ts` | the moving parts |

Debugging: `npm run -s shot -- model src/content/vehicles/fire-engine/index.ts --views front-right,back-left,right,front`.
