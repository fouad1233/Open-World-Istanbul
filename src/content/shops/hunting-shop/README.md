# hunting-shop

Av bayii ve balıkçılık (hunting and fishing shop). Covers: `shop.hunting`, `shop.hunting_gear_shop`, `shop.weapons`, `shop.fishing`, `shop.outdoor`, `shop.scuba_diving`, `shop.water_sports`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M -->|walk in| R[interior hunting-shop]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
