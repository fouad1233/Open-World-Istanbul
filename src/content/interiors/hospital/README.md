# hospital: acil servis

Emergency hall: desk, coloured guide lines, waiting rows, three treatment bays with monitors.

```mermaid
flowchart LR
  I[index.ts<br/>plan, people, treatment] --> P[parts.ts<br/>bed, drip, monitor, curtain, seats, desk]
  I -->|benches, pose, sell| K[kit/rooms]
  I -->|heal| H[player health, service.hospital]
```

The bill grows with the damage. Who has no money gets a dressing: a quarter of the health for nothing.
