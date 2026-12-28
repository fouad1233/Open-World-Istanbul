# Kule FM 93.6 (rap-kule)

Beats without words; the rapping is left to the listener. There is no Turkish rap under a free licence. Presenter: MC Asansörsüz.

```mermaid
flowchart LR
  P[tools/music/pieces.json] -->|build.py| E[records.ts<br/>recordings, sign] --> I[index.ts<br/>name, colour, frequency] --> R[radio module]
  X[words.ts<br/>slogans, presenter] --> I
```
