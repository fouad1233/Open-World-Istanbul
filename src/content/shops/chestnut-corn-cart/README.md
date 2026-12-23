# chestnut-corn-cart

Kestane ve mısır arabası (chestnut and corn cart). Covers: no map type: stands on the pavement.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  P["props: chestnut-corn-cart, chestnut-cart, corn-cart, corn-pot"] --> M
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
