# Drawing

```mermaid
flowchart LR
  T[textures.ts] --> M[material.ts<br/>skinning, head turn, eyelids, fur edge] --> H[herd.ts<br/>begin, add, end]
  H --> D[(2 draw calls per family)]
```

Positions are relative to the point given to `begin` (the player), otherwise 32-bit numbers would shake a cat ten kilometres from the origin.
Only the near mesh throws shadows.
