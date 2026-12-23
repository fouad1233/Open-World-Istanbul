# police-station: polis karakolu

Duty desk on a step, desks full of files, a cell with a guest, a notice board with a wanted gull.

```mermaid
flowchart LR
  I[index.ts<br/>plan, people, surrender] --> P[parts.ts<br/>desks, bars, lockers, board, flag]
  I -->|stars x 750 lira| W[wanted.set 0]
  I -->|live| D[cell-door node]
```

With wanted stars the desk offers to pay the fine and clears them; without them it takes reports and pours tea.
