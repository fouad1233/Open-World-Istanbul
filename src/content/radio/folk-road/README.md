# Radyo Çeşme 98.3 (folk-road)

Old songs of Ankara, Kars, Elazığ and the Aegean, sung and played on saz, oud, violin and davul. Presenter: Sazcı Hıdır Emmi.

```mermaid
flowchart LR
  P[tools/music/pieces.json] -->|build.py| E[records.ts<br/>recordings, sign] --> I[index.ts<br/>name, colour, frequency] --> R[radio module]
  X[words.ts<br/>slogans, presenter] --> I
```
