# eatery

Esnaf lokantası (tradesmen’s eatery). Covers: `amenity.restaurant`, `shop.soup_shop`, `amenity.canteen`, `craft.caterer`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M -->|walk in| R[interior eatery]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
