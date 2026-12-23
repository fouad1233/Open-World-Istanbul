# boat-dealer

Tekne satışı (boat dealer). Covers: `shop.boat`, `leisure.marina`, `amenity.boat_storage`, `craft.boatbuilder`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
