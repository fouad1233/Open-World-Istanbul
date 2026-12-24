# npcs/mind — what people do

```mermaid
flowchart LR
  S[senses.ts<br/>cars, weapons, the player] --> T[task.ts<br/>start, finish, RANK]
  T --> W[tasks/<br/>walk, act, danger, ordered]
  AC[activities.ts<br/>name to pose, thing, lines] --> W
  ST[street.ts<br/>all a mind may know] --> S & W
```

A task is an object with `begin`, `think` (true = finished) and `end`. It knows the city only through `Street`, so tests can bring their own.
