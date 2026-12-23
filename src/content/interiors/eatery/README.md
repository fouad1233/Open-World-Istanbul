# eatery: esnaf lokantası

Lunch room for working people: twelve warm trays under glass, marble tables, bread chest, board with the dishes of the day.

```mermaid
flowchart LR
  I[index.ts<br/>plan, tables, people, offers] --> P[parts.ts<br/>steam counter, foods, tables, fridge]
  I --> S[kit/rooms sell<br/>dialog, money, backpack]
```

What is bought goes into the backpack; whoever sits down at a table can eat it there (module `seating`).
A new dish on the counter is one case in `tray` (`parts.ts`).
