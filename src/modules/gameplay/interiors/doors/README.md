# doors

```mermaid
flowchart LR
  P[DistrictPlace with interior] --> D[doors.ts]
  F[def.door, when no district has the room] --> D
  D --> S[doorstep.ts<br/>free ground in front of the wall] --> O[interactable, blip]
  D -->|14 m| W[prepare the room in the worker]
  C[container.ts] --> B[container for the rubbish bag]
```

`findDoorstep` is pure and tested. The street container is only put up when the city has no bin within 35 m of a home.
