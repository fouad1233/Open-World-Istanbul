# dsp — signal processing without Web Audio

Pure functions and classes on `Float32Array`; they run in workers and in tests.

```mermaid
flowchart LR
  BQ[biquad.ts<br/>filters] --> SK[sketch.ts<br/>noise, tone, struck modes, throat, string] --> BK[bake.ts<br/>recipe to samples] --> CL[clips.ts<br/>pieces of files]
  LV[level.ts<br/>loudness, offset, soft peaks] --> BK
```

- `Sketch.bed` and `filter(..., periodic)` run a loop through the filter twice; the second pass starts in the state the loop ends in.
- `clips.ts` plays pieces of the files `pack-*.mp3`; they are fetched one after the other, the most urgent first. `bake.ts` runs in `tools/sounds/pack.mjs`, and here only when a file is missing.
