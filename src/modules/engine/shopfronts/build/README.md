# build — geometry of the fronts

```mermaid
flowchart LR
  A[Shop] --> L[layout.ts<br/>heights] --> F[fronts.ts<br/>rows for the shader]
  L --> B[boards.ts<br/>name board, awning, blade, lane sign]
  A --> G[goods.ts<br/>crates, sacks, racks]
  A --> S[steps.ts] & G
  R[ground.ts] --> S & G
  B & G & S --> M[mesh.ts] --> C[cells.ts<br/>one 128 m square]
```

| File | Job |
| --- | --- |
| `layout.ts` | upper edge of the glass and place of the board; shader and geometry share it |
| `fronts.ts` | 24 numbers per front; the comment above `frontRows` names them |
| `cells.ts` | everything of one square; asks the plan of the facade how far bay windows stand out |
| `boards.ts` | what carries a text; texts go out as `ModelSign` |
| `goods.ts` | what stands on the pavement; left out where the ground is a road or falls away |
| `steps.ts` | steps and handrail where the street lies up to 2.4 m below the floor |
| `ground.ts` | height of the street, where something may stand, how far the house across is |
| `mesh.ts` | growing buffers in the frame of a front: u right, v up, d out of the wall |
