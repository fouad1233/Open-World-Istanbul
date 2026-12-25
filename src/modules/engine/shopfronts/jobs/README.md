# jobs — worker side

```mermaid
flowchart LR
  T[tile.ts] --> R[rows of all fronts]
  C[cell.ts] --> S[one 128 m square]
  X[texts.ts] --> F[distance fields of new sign texts]
  W[windows.ts] --> P[window pictures, once]
```

`tile` and `cell` ask `shopsOf` for the same list, which stays in memory for the last eight tiles of a worker.
