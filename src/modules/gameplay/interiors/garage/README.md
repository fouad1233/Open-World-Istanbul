# garage

```mermaid
flowchart LR
  S[save: cars] --> R[stored-cars.ts readCars] --> A[garage.ts attachGarage] -->|spawn in bays| V[vehicles service]
  P[player drives in] --> A
  A --> G[garage-panel repair, paint]
  A -->|leave| S
```

Cars are real vehicles only while the player is inside; in the save they are id, colour, livery, health and bay. A full garage, a bus or a boat stays outside (`fitsBay`, asked in `Interiors.enter`). The room lists its places in `InteriorDef.bays`.
