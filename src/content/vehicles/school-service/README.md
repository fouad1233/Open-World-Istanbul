# school-service — Kanat Servis 17

White school service van (5.65 x 2.0 m) on the kit's van shape: glass all round, yellow `OKUL TAŞITI` boards on roof and tail, a red `DUR` lamp at the back and a stop sign folded on the left flank (node `stop-sign`, hinged at its front edge; nothing swings it yet).

```mermaid
flowchart LR
  V["vanShape + CarSpec"] --> C["carDef (kit/vehicle)"] --> D[def: VehicleDef]
  E["extra: boards, DUR lamp, node stop-sign"] --> C
```

| File | What it holds |
| --- | --- |
| `vehicle.json` | name, class, price, traffic weight, colours, dimensions |
| `index.ts` | car spec, boards, stop sign |
| `school-service.test.ts` | `checkVehicle`: wheels, seats, size and triangle budgets |

Debugging: `npm run -s shot -- model src/content/vehicles/school-service/index.ts --views front-right,back-left,right,front --nohuman`; the body is white for every seed.
