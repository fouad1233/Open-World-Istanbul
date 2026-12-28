# Bodrum Kat FM 101.4 (club-karakoy)

What a Karaköy cellar plays after midnight: synthesizers, disco, house. Presenter: Sarp Zilbasan.

```mermaid
flowchart LR
  P[tools/music/pieces.json] -->|build.py| E[records.ts<br/>recordings, sign] --> I[index.ts<br/>name, colour, frequency] --> R[radio module]
  X[words.ts<br/>slogans, presenter] --> I
```
