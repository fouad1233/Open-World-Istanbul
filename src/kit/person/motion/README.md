# kit/person/motion — how people move

Clips written in code from biomechanics, no recorded data. In work: this page is completed with the last step.

```mermaid
flowchart LR
  C[clips/*<br/>key poses, gaits] --> S[solve.ts<br/>controls → pose] --> K[clip.ts<br/>baked table] --> P[pose.ts<br/>sample, blend, mask]
```
