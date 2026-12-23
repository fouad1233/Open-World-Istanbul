# car-dealer

Oto galeri (car dealer). Covers: `shop.car`, `shop.motorcycle`, `shop.motors`, `shop.caravan`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
