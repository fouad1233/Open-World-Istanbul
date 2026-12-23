# Jobs

```mermaid
flowchart LR
  B[bake.ts<br/>shapes and movements of a family] --> P[picture.ts]
  C[coats.ts<br/>some layers of the coat texture] --> P
```

Both only wrap functions of `@kit/animal`. The coats are split into four jobs so that several workers share them.
