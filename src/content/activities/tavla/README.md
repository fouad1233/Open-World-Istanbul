# tavla — backgammon

Complete rules, three opponents, first to three points; a gammon (mars) counts two.

```mermaid
flowchart LR
  R[rules.ts<br/>steps, plays, points] --> O[opponent.ts<br/>judge, think] --> I[index.ts<br/>match, choosing]
  R --> P[paint.ts<br/>board, pieces, dice] --> I
  W[words.ts<br/>names of throws, banter] --> I
```

| File | Job |
| --- | --- |
| `rules.ts` | both dice if possible, otherwise the higher one; bar, bearing off |
| `opponent.ts` | çırak guesses, kalfa has rules of thumb, usta looks one throw ahead (over several frames) |
| `paint.ts` | board fitted to the picture; which point the pointer is over |
| `words.ts` | Şeş beş! |
