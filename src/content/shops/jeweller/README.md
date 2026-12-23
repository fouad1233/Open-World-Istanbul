# jeweller

Kuyumcu (jeweller). Covers: `shop.jewelry`, `craft.jeweller`, `shop.watches`, `craft.clockmaker`, `craft.watchmaker`, `shop.pawnbroker`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  D["icons.ts<br/>drawings of its own goods"] --> I
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
