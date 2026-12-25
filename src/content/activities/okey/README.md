# okey — tiles against three

One hand: runs, sets or seven pairs with 14 tiles, okey and false okey. Winning pays the table, with pairs or a thrown okey more.

```mermaid
flowchart LR
  R[rules.ts<br/>arrange, finished, chooseDiscard] --> I[index.ts<br/>turns, drag and drop]
  R --> P[paint.ts<br/>table, rack, tiles] --> I
```

| File | Job |
| --- | --- |
| `rules.ts` | exact search for the best groups; the computer uses it for its discards |
| `paint.ts` | layout and hit boxes |
