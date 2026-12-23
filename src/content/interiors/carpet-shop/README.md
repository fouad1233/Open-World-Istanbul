# carpet-shop: halı dükkânı

Carpets on every wall, piles, a loom, a bench at the window over the Golden Horn; the dealer rolls out one carpet after the other.

```mermaid
flowchart LR
  I[index.ts<br/>plan, people, unrolling] --> P[parts.ts<br/>carpet, roll, pile, loom]
  I --> H[haggle.ts<br/>price, mood, pure]
  I -->|live| N[nodes sheet.n + roll.n]
```

`carpet` stacks coloured layers one millimetre apart; `CARPETS` holds the seven patterns. The three on show are a sheet that grows along z and a roll that gets thinner. Bought carpets are counted in `room.state.carpets`.
