# hotel

Otel (hotel). Covers: `tourism.hotel`, `tourism.guest_house`, `tourism.hostel`, `tourism.motel`, `tourism.apartment`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M -->|walk in| R[interior hotel-room]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
