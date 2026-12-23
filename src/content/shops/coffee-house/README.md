# coffee-house

Kahveci (coffee shop). Covers: `amenity.cafe`, `shop.coffee`, `shop.tea`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
