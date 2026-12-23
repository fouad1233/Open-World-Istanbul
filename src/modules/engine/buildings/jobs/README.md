# jobs — worker side of the buildings

```mermaid
flowchart LR
  T[TileSource + styles] --> S[shell.ts] & C[cell.ts]
  F[FarData.buildings] --> R[far.ts]
  B[bays.ts] --> A[(texture arrays)]
```

Inputs and outputs are described in `src/contracts/ext/buildings.ts`.
