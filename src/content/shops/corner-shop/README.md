# corner-shop

Bakkal (corner shop). Covers: `shop.convenience`, `shop.grocery`, `shop.general`, `shop.kiosk`, `shop.alcohol`, `shop.wine`, `shop.beverages`, `shop.tobacco`, `shop.newsagent`, `shop.food`, `shop.water`, `shop.water_delivery`, `shop.water_supplier`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M -->|walk in| R[interior corner-shop]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
