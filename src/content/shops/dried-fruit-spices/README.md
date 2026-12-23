# dried-fruit-spices

Kuruyemişçi ve baharatçı (nuts and spices). Covers: `shop.nuts`, `shop.spices`, `shop.deli`, `shop.herbalist`, `shop.attar`, `shop.health_food`, `shop.beekeeper`, `shop.rice`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  D["icons.ts<br/>drawings of its own goods"] --> I
  P["props: stall-nuts, stall-spices, stall-olives, stall-cheese"] --> M
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
