# ride — people on board

```mermaid
flowchart LR
  P[player] --> J["journey.ts<br/>inside? ticket, voice, stairs"] --> B{{below: line and place}}
  P -- driver's seat --> C["driving.ts: Cab<br/>power, brake, doors, score"]
  X["crowd.ts<br/>figures without a brain"] --> T[trains and platforms near by]
```

`rate(off, jolt, late)` gives 0..100 for a stop: 55 for the place, 35 for softness, 10 for the time. A missed station costs 50 points, a red light 25.
The figures are pictures, not entities: wheels cannot hurt them and nobody can talk to them.
