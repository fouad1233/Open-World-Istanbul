# Fırtına FM 104.6 (black-sea-storm)

From Trabzon out to sea. One song of the Black Sea, and the fiddles and pipes of other rainy coasts, the relatives of kemençe and tulum; a klezmer tune stands for Odessa. Presenter: Kaptan Temel.

```mermaid
flowchart LR
  P[tools/music/pieces.json] -->|build.py| E[records.ts<br/>recordings, sign] --> I[index.ts<br/>name, colour, frequency] --> R[radio module]
  X[words.ts<br/>slogans, presenter] --> I
```
