# garage

```mermaid
flowchart LR
  S[save: cars] --> R[stored-cars.ts readCars] --> A[garage.ts attachGarage] -->|spawn in bays| V[vehicles service]
  P[player drives in] --> A
  A --> G[garage-panel repair, paint]
  A -->|leave| S
```

Cars are real vehicles only while the player is inside; in the save they are id, colour, health and bay. The room lists its places in `InteriorDef.bays`.
