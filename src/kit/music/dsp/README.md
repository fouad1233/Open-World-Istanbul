# music/dsp — signal processing

Classes that change `Float32Array` blocks in place. No Web Audio, no allocation while playing.

```mermaid
flowchart LR
  F[filters.ts<br/>Biquad, SweepFilter] --> E[effects.ts<br/>Reverb, Echo, Ensemble, Phaser, Amp, Wah]
  F --> D[dynamics.ts<br/>Compressor, Limiter]
  N[noise.ts] --> I[instruments]
  X[fft.ts<br/>spectrum to wave table] --> I
  E --> S[engine/score-player] --> B[engine/renderer] 
  D --> B
```

Traps: recursive filters fall into denormal numbers when the input goes silent and become ten times slower, so every state is flushed or fed with 1e-18. `Amp` clips at twice the rate and is loudness-neutral: more `drive` means more colour, not more level.
