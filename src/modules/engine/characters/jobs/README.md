# characters/jobs

```mermaid
flowchart LR
  L[look, level] --> B[body.ts<br/>loads people.bin.gz once per worker] --> P[pieces of 64 triangles]
  C[clip, skeleton] --> K[clip.ts<br/>keeps baked clips] --> R[rows of matrices, or the Clip itself]
  I[prop id] --> T[prop.ts] --> M[full model + few triangles for both hands]
```

| Job | Time after the first call |
| --- | --- |
| `characters/body` | 1 to 4 ms; the first one in a worker reads the bodies (0.2 s) |
| `characters/clip` | 2 to 60 ms |
| `characters/prop` | 1 to 10 ms |

Types: `src/contracts/ext/characters.ts`. The jobs import nothing of three.js.
