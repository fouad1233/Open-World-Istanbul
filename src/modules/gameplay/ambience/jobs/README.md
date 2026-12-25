# jobs

```mermaid
flowchart LR
  M[sounds/register.ts] -- "ambience/bake {name, variant}" --> W[bake.ts in a worker] -- "samples, rate" --> M
```
