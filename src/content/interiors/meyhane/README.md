# meyhane: tavern with live music

Three long tables full of starters, a band in the corner, photographs up to the ceiling, coloured bulbs.

```mermaid
flowchart LR
  I[index.ts<br/>plan, seats, people, dance, toast] --> P[parts.ts<br/>longTable, meze, bar, kanun, oud, bulbs]
  I -->|playMusic fasil| M[kit/rooms music]
  I -->|sell, pose| K[kit/rooms]
```

Seats are computed from `TABLES`; the ones in `GUESTS` are taken, all others can be used by the player.
