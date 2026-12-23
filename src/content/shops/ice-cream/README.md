# ice-cream

Maraş dondurmacısı (maraş ice cream). Covers: `amenity.ice_cream`, `shop.ice_cream`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  P["props: ice-cream-stand"] --> M
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
