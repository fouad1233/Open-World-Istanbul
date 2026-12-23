# meyhane

Meyhane (meyhane). Covers: `amenity.bar`, `amenity.pub`, `amenity.nightclub`, `amenity.biergarten`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  D["icons.ts<br/>drawings of its own goods"] --> I
  M -->|walk in| R[interior meyhane]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
