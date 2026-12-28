# Simit FM 95.8 (bosphorus-pop)

Light pop for the coast road, most of it without words. There is no Turkish pop under a free licence. Presenter: Pelin Susam.

```mermaid
flowchart LR
  P[tools/music/pieces.json] -->|build.py| E[records.ts<br/>recordings, sign] --> I[index.ts<br/>name, colour, frequency] --> R[radio module]
  X[words.ts<br/>slogans, presenter] --> I
```
