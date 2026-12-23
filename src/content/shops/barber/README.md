# barber

Berber (barber). Covers: `shop.hairdresser`, `shop.beauty`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M -->|walk in| R[interior barber]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
