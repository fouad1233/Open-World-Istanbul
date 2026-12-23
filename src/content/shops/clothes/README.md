# clothes

Giyim mağazası (clothes shop). Covers: `shop.clothes`, `shop.textiles`, `shop.leather`, `shop.fashion_accessories`, `shop.accessories`, `shop.accessory`, `shop.bag`, `shop.bag_shop`, `shop.tailor`, `craft.tailor`, `craft.dressmaker`, `shop.sports`, `shop.baby_goods`, `shop.second_hand`, `shop.mall`, `shop.shopping_mall`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M -->|walk in| R[interior clothes-shop]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
