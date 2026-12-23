# tea-house: kıraathane

Neighbourhood tea house, 8 x 10 m: felt tables with backgammon and okey, stove, tea corner, papers on sticks.

```mermaid
flowchart LR
  I[index.ts<br/>plan, seats, people, offers] --> P[parts.ts<br/>tables, games, boiler, counter]
  I --> D[dice.ts<br/>names and points of the dice]
  I -->|dialog, economy, inventory| S[services]
```

- `TABLES` places everything around a table: chairs, seats, glasses, lamp.
- Backgammon is three rounds of dice against Uncle Hüseyin, safe or bold (`dice.ts`, tested). Wins are kept in `room.state`.
