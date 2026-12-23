# shoes

Ayakkabıcı (shoe shop). Covers: `shop.shoes`, `shop.shoe_repair`, `craft.shoemaker`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
