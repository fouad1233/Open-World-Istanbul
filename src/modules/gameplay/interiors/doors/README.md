# doors

```mermaid
flowchart LR
  P[DistrictPlace with interior] --> D[doors.ts]
  F[def.door, when no district has the room] --> D
  D --> S[doorstep.ts<br/>free ground in front of the wall] --> O[interactable, blip]
  D -->|14 m| W[prepare the room in the worker]
  S --> E[entrance.ts<br/>the door on the wall, lamp, sign]
  C[container.ts] --> B[container for the rubbish bag]
```

`findDoorstep` and `wallBehind` are pure and tested. Rooms with a `door` of their own get a visible entrance on the wall (homes a number plate, public rooms a sign, coloured by `def.blip`); places of a district use the door that is modelled there. All entrances side by side: `npm run -s shot -- model src/modules/gameplay/interiors/dev/entrances.ts`. The street container is only put up when the city has no bin within 35 m of a home.
