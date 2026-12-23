# bookshop

Kitapçı ve sahaf (bookshop). Covers: `shop.books`, `shop.stationery`, `shop.copyshop`, `shop.library`, `shop.music`, `shop.toys`, `shop.games`, `shop.hobby`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  D["icons.ts<br/>drawings of its own goods"] --> I
  M -->|walk in| R[interior bookshop]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
