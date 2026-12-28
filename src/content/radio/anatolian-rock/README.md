# Radyo Bozkır 102.7 (anatolian-rock)

Electric guitars of the steppe, the desert and the beach. Anatolian rock itself is not to be had under a free licence. Presenter: Cemşit Abi.

```mermaid
flowchart LR
  P[tools/music/pieces.json] -->|build.py| E[records.ts<br/>recordings, sign] --> I[index.ts<br/>name, colour, frequency] --> R[radio module]
  X[words.ts<br/>slogans, presenter] --> I
```
