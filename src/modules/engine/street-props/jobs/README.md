# street-props/jobs

```mermaid
flowchart LR
  A[arrays of the roads module] --> B[city.ts: once] --> C[roads per tile, lamps of the city]
  C --> D[tile.ts: per near tile] --> E[PlacedProps]
  F[kinds] --> G[shapes.ts: once per kind, eight at a time] --> H[PropShape]
```

`city.ts` also exports `streetsOf`, which cuts the roads of one tile out of the whole for the message to the worker.
