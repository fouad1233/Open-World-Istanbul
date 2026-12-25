# enduro — the motocross motorcycle

"Kawar 450" (invented): 21 inch front and 19 inch rear knobbly tyres on spoked black rims, long gold fork, high beak,
number plate mask, radiator shrouds, flat seat up onto the tank and a high exhaust.

```mermaid
flowchart LR
  W[wheel.ts: knobbyWheel] --> FR[front] & R[rear wheel]
  FR & R & C[chassis: frame, engine, exhaust, chain] & B[bodywork: plastics] --> D[bikeDef] --> V[VehicleDef]
```

| File | Job |
| --- | --- |
| `index.ts` | frame, plastics, chassis, definition |
| `wheel.ts` | knobbly spoked wheel (the kit has smooth tyres only) |
