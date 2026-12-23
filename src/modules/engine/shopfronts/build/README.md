# build — geometry of the fronts

```mermaid
flowchart LR
  A[Shop] --> L[layout.ts<br/>heights] --> F[fronts.ts<br/>rows for the shader]
  L --> B[boards.ts<br/>name board, awning, blade, lane sign]
  A --> G[goods.ts<br/>crates, sacks, racks]
  B & G --> M[mesh.ts] --> C[cells.ts<br/>one 128 m square]
```

| File | Job |
| --- | --- |
| `layout.ts` | upper edge of the glass and place of the board; shader and geometry share it |
| `fronts.ts` | 24 numbers per front; the comment above `frontRows` names them |
| `cells.ts` | everything of one square; asks the plan of the facade how far bay windows stand out |
| `boards.ts` | what carries a text; texts go out as `ModelSign` |
| `goods.ts` | what stands on the pavement; left out where the ground is a road or falls away |
| `mesh.ts` | growing buffers in the frame of a front: u right, v up, d out of the wall |
