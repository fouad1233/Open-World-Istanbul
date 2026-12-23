# kebab-house

Dönerci ve kebapçı (döner and kebab house). Covers: `amenity.restaurant`, `amenity.fast_food`, `amenity.food_court`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
