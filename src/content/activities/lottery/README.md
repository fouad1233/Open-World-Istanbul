# lottery — tickets and scratch cards

Invented lottery with game money: cards at once, tickets drawn at 20:00 of the game day, news by phone.

```mermaid
flowchart LR
  D[draw.ts<br/>prizes, cards] --> I[index.ts<br/>scratching, live draw]
  E[(env:hour)] --> I --> T[(phone)]
```

| File | Job |
| --- | --- |
| `draw.ts` | chances; the house keeps a little, see the test |
