# greengrocer

Manav (greengrocer). Covers: `shop.greengrocer`, `shop.fruit`, `amenity.marketplace`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  P["props: stall-fruit, stall-vegetables, stall-greens, stall-berries"] --> M
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
