# horse races

Seven invented horses, odds that fit the simulation, one race drawn from the side.

```mermaid
flowchart LR
  R[race.ts<br/>field, odds, race] --> I[index.ts<br/>bet, track, horses]
```

| File | Job |
| --- | --- |
| `race.ts` | simulation and odds; the test plays 500 races |
