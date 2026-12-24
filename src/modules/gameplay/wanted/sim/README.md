# sim — chases without a picture

```mermaid
flowchart LR
  R[(real road net)] --> P[pursuit.ts<br/>player and units as points] --> O[escaped, arrested,<br/>still chased]
  L[../law<br/>the rules of the game] --> P
  O --> T[chase.test.ts<br/>table for every star]
```

For balancing: change `law/rules.ts`, then `npx vitest run src/modules/gameplay/wanted --silent=false` and read the table. Only used by tests. What it leaves out: ramming, road blocks, shots, traffic.
