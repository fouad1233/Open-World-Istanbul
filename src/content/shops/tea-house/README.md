# tea-house

Kıraathane (tea house). Covers: `amenity.cafe`, `amenity.internet_cafe`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M -->|walk in| R[interior tea-house]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
