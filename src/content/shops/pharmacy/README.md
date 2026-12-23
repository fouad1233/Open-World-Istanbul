# pharmacy

Eczane (pharmacy). Covers: `amenity.pharmacy`, `healthcare.pharmacy`, `shop.chemist`, `shop.cosmetics`, `shop.perfumery`, `shop.medical_supply`, `shop.medical`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  D["icons.ts<br/>drawings of its own goods"] --> I
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
