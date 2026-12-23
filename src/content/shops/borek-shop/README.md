# borek-shop

Börekçi (börek shop). Covers: `amenity.fast_food`, `shop.pasta`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
