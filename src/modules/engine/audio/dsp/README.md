# dsp — signal processing without Web Audio

Pure functions and classes on `Float32Array`; they run in workers and in tests.

```mermaid
flowchart LR
  BQ[biquad.ts<br/>filters] --> SK[sketch.ts<br/>noise, tone, struck modes, throat, string] --> BK[bake.ts<br/>recipe to samples] --> CL[clips.ts<br/>AudioBuffer store]
  LV[level.ts<br/>loudness, offset, soft peaks] --> BK
```

- `Sketch.bed` and `filter(..., periodic)` run a loop through the filter twice; the second pass starts in the state the loop ends in.
- `clips.ts` keeps one-shots and throws away the oldest unused loops above 40 MB.
