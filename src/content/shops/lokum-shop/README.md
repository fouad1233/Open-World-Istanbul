# lokum-shop

Lokumcu ve şekerci (turkish delight shop). Covers: `shop.confectionery`, `shop.candy`, `shop.chocolate`, `craft.confectionery`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
