# Radyo Efkâr 91.4 (arabesque-heart)

Violins and folk songs for people with a sorrow. It used to be an arabesk station; there is no arabesk under a free licence, and the presenter says so in his way. Presenter: Efkârlı Cevat.

```mermaid
flowchart LR
  P[tools/music/pieces.json] -->|build.py| E[records.ts<br/>recordings, sign] --> I[index.ts<br/>name, colour, frequency] --> R[radio module]
  X[words.ts<br/>slogans, presenter] --> I
```
