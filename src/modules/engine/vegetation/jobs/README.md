# vegetation/jobs — work in the worker

```mermaid
flowchart LR
  S[shapes.ts] --> A["all plant models as numbered corners, once"]
  T[tile.ts] --> B["plants of one tile: base and extra blocks"]
  F[far.ts] --> C["woods of the whole city, once"]
```

Thin wrappers: the logic is in `../shapes.ts`, `../scatter.ts` and `../far-woods.ts`, where the tests reach it. Types: `src/contracts/ext/vegetation.ts`.
