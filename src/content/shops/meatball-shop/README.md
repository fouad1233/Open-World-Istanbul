# meatball-shop

Köfteci (meatball shop). Covers: `amenity.restaurant`, `amenity.fast_food`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
