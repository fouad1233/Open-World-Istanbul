# jogging

The player keeps the body: distance, pace, calories in simits, a round per place on the map.

```mermaid
flowchart LR
  R[run.ts<br/>metres, pace, kcal] --> I[index.ts<br/>rounds, watch] --> W[(map: waypoint)]
```

| File | Job |
| --- | --- |
| `run.ts` | the watch |
