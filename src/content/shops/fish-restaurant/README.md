# fish-restaurant

Balık lokantası (fish restaurant). Covers: `amenity.restaurant`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M -->|walk in| R[interior fish-restaurant]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
