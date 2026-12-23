# fish-boat

Balık ekmek teknesi (fish sandwich boat). Covers: no map type: stands on the pavement.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  P["props: fish-sandwich-stall"] --> M
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
