# vespina — the rounded Italian scooter

"Vespina Piazza 150" (invented), mint green first: curved leg shield with chrome edge and central tie, two bulging side cowls,
mudguard that turns with the wheel, round lamp on the handlebar housing, brown two-level saddle and a chrome rack.

```mermaid
flowchart LR
  F[FRAME] --> FR[front: wheel, mudguard, bar housing]
  S[shield: two bent skins + trim] 
  B[body: floor, centre, cowls, exhaust]
  R[rear: saddle, rack, lamp]
  FR & S & B & R --> D[bikeDef] --> V[VehicleDef]
```

Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
