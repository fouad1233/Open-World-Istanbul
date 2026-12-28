# Radyo Efkâr 91.4 (arabesque-heart)

Strings and pianos for people with a sorrow. It used to be an arabesk station; there is no arabesk under a free licence, so the presenter let the words go and kept the violins. Presenter: Efkârlı Cevat.

```mermaid
flowchart LR
  P[tools/music/pieces.json] -->|build.py| E[records.ts<br/>recordings, sign] --> I[index.ts<br/>name, colour, frequency] --> R[radio module]
  X[words.ts<br/>slogans, presenter] --> I
```
