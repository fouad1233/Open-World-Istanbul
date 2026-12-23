# landmarks/jobs

```mermaid
flowchart LR
  S[landmark-system.ts] -->|file, id, lod| B[build.ts<br/>one model for LOD 0 or 1] --> S
  S -->|up to 6 sources| H[silhouettes.ts<br/>LOD 2, coarse copy, feet] --> S
```

Input and output: `src/contracts/ext/landmarks.ts`. `silhouettes` answers with a message for a landmark that throws, so one bad file does not spoil its batch; `build` rejects.
