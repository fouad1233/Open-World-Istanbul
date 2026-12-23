# kokorec-shop

Kokoreççi (kokoreç shop). Covers: `amenity.fast_food`, `shop.pickle`, `shop.pickles`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  P["props: kokorec-stand"] --> M
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
