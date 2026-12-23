# florist

Çiçekçi (florist). Covers: `shop.florist`, `shop.garden_centre`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  D["icons.ts<br/>drawings of its own goods"] --> I
  P["props: stall-flowers"] --> M
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
