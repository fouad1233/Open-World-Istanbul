# Dokuz Sekiz FM 97.9 (roman-party)

A wedding that never ends. Clarinet, violin, accordion and davul from Thrace, the Balkans and the klezmer bands. Presenter: Takıcı Necati.

```mermaid
flowchart LR
  P[tools/music/pieces.json] -->|build.py| E[records.ts<br/>recordings, sign] --> I[index.ts<br/>name, colour, frequency] --> R[radio module]
  X[words.ts<br/>slogans, presenter] --> I
```
