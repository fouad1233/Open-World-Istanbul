# petrol-station

Benzin istasyonu (petrol station). Covers: `amenity.fuel`, `shop.fuel`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
