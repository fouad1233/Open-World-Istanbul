# vfx/jobs

```mermaid
flowchart LR
  L[VfxSystem.load] -->|vfx/atlas| W[atlas.ts in a worker] --> S[sprite sheet and noise] --> L
```
