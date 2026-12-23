# line — where every train is at every second

```mermaid
flowchart LR
  W[both ways of a line] --> C["circuit.ts<br/>out, crossover, back, crossover"]
  B["beside.ts<br/>where is the other track?"] --> C --> T["timetable.ts<br/>time to place and speed"] --> R["run.ts<br/>one train, may be late"] --> L["line.ts<br/>all trains, distances, arrivals"]
  H["hazards.ts<br/>lights, people, cars"] -- metres that are free --> R
```

- `u` = metres along the circuit of the middle of the train; `s` = metres on a way of the `rails` service.
- The map draws some double tracks nearer to each other than two trams are wide (Sultanahmet: 1.5 m). `Beside.shift` moves trains apart there. Tracks closer than 1.2 m are a single track.
- Lines with two trains are `coupled`: when one waits both wait, so they always pass each other at the same siding (`passAt`).
- A train must not enter a terminal before the one ahead has cleared the crossover (`Line.ahead`).
