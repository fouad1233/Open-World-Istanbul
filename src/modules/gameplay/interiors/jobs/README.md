# jobs

```mermaid
flowchart LR
  W[Workshop] -->|interiors/build id, seed| B[build.ts] --> M[ModelData]
  W -->|interiors/view view, seed| V[view.ts] --> P[InteriorPainting]
```

Both run in a worker; without the `jobs` service the workshop calls the same functions directly.
