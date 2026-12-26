# jobs — drawing sounds in a worker

```mermaid
flowchart LR
  C[dsp/clips.ts] -->|"jobs.run('audio/bake', { id, variant })"| B[bake.ts] --> R[recipes] --> C
  C -->|"jobs.run('audio/level', { channels, ... })"| N[level.ts<br/>recordings to the loudness of their recipe] --> C
  V[mix/reverb.ts] -->|"jobs.run('audio/echo', { space, rate })"| E[echo.ts] --> I[mix/impulse.ts] --> V
```

A crowd loop takes up to 0.7 s to draw. Without the `jobs` module the same code runs on the main thread.
