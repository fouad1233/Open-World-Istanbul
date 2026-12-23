# supermarket

Süpermarket (supermarket). Covers: `shop.supermarket`, `shop.department_store`, `shop.wholesale`, `shop.dairy`, `shop.cheese`, `shop.farm`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
