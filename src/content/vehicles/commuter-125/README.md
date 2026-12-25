# commuter-125 — the neighbourhood motorcycle

"Mondo 125" (invented): spoked 18 inch wheels, round chrome lamp, teardrop tank with knee pads, long flat seat, chrome exhaust,
twin shocks, crash bar and a carrier. Liveries are the load: water jug (`su`), gas cylinder (`tup`), bread crate (`ekmek`).

```mermaid
flowchart LR
  F[FRAME] --> FR[front] & C[chassis] & B[bodywork]
  L[loads.ts: su, tup, ekmek] --> D
  FR & C & B --> D[bikeDef] --> V[VehicleDef]
```

Without a livery the seed picks the load. A new load is one function in `loads.ts` and one name in `LOADS`.
