# samples — recordings

```mermaid
flowchart LR
  T[takes.ts<br/>written by tools/sounds/cut.py] --> L[library.ts<br/>fetch once, decode off the main thread]
  F[public/sounds/*.mp3<br/>real-*, pack-*, engines] --> L
  L -->|loops| E[live/engine.ts, horns.ts, road.ts]
  PK[pack.ts<br/>written by tools/sounds/pack.mjs] --> C[dsp/clips.ts]
  L -->|one-shots and beds| C
```

- Loops play inside the whole file with `loopStart` and `loopEnd`. Every loop has a margin of itself around it, so the delay that MP3 decoders add does no harm.
- A voice whose file has not arrived yet is silent and starts by itself; without the file the game goes on.
