# fishmonger

Balıkçı (fishmonger). Covers: `shop.seafood`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  P["props: stall-fish"] --> M
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
