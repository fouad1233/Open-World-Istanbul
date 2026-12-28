# Radyo Dersaadet 88.2 (classical-istanbul)

An old song of Üsküdar and the romantic orchestra that looked to the East. From eleven at night until one, the Shellac Hour: Turkish records of 1916 to 1919. Presenter: Nezih Bey.

```mermaid
flowchart LR
  P[tools/music/pieces.json] -->|build.py| E[records.ts<br/>recordings, sign] --> I[index.ts<br/>name, colour, frequency] --> R[radio module]
  X[words.ts<br/>slogans, presenter] --> I
```
