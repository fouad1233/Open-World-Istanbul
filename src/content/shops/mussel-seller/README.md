# mussel-seller

Midyeci (stuffed mussel seller). Covers: no map type: stands on the pavement.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  P["props: mussel-stand"] --> M
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
