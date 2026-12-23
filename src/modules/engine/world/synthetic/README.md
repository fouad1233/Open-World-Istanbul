# world/synthetic — an invented city

The compiled map is large and not in the repository. Until it is there, and in tests, this folder writes the same files from a few formulas.

```mermaid
flowchart LR
  C["city.ts<br/>coast, hills, street grid, houses, one bridge"] --> K[compile.ts<br/>columns of docs/world-format.md] --> W[write-columns.ts<br/>OWC container]
  W --> F[synthetic-files.ts<br/>same interface as the download]
  L[local-jobs.ts<br/>jobs without workers] --> T[world.test.ts]
```

The coast follows the real one in a few strokes, so real coordinates land on the right shore. Streets run every 128 x 64 m, a bridge with a deck crosses at Ortaköy.
It is only loaded when `index.json` is missing in development, or with `?synthetic`.
