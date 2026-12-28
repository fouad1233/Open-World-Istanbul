# Gece Vapuru 89.9 (night-ferry)

Quiet beats and guitars for the last ferry. Presenter: Kaptan Nilüfer.

```mermaid
flowchart LR
  P[tools/music/pieces.json] -->|build.py| E[records.ts<br/>recordings, sign] --> I[index.ts<br/>name, colour, frequency] --> R[radio module]
  X[words.ts<br/>slogans, presenter] --> I
```
