# snack-bar

Büfe (snack bar). Covers: `amenity.fast_food`, `amenity.juice_bar`, `shop.kiosk`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  P["props: juice-stand, rice-cart"] --> M
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
