# patisserie

Pastane ve baklavacı (patisserie and baklava). Covers: `amenity.cafe`, `shop.pastry`, `shop.dessert`, `shop.dessert_shop`, `shop.desserts`, `craft.confectionery`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M -->|walk in| R[interior patisserie]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
