# simit-cart

Simitçi (simit cart). Covers: no map type: stands on the pavement.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  P["props: simit-cart, simit-rack"] --> M
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
