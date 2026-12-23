# tea-garden

Çay bahçesi (tea garden). Covers: `amenity.cafe`, `amenity.hookah_lounge`, `shop.hookah`, `leisure.outdoor_seating`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M -->|walk in| R[interior nargile-garden]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
