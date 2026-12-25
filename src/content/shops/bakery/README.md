# bakery

Fırın (bakery). Covers: `shop.bakery`, `craft.bakery`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  P["props: stall-bread"] --> M
  M -->|walk in| R[interior bakery]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
