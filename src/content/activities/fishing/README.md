# fishing

Fourteen fish of the Bosphorus by season, water, bait and hour; record book in the saved memory.

```mermaid
flowchart LR
  F[fish.ts<br/>table, chances, weights] --> I[index.ts<br/>cast, strike, sell or grill]
  T[fight.ts<br/>tension of the line] --> I
  P[paint.ts<br/>fish and catch card] --> I
  S[(spots: fishing)] & H[rod in the hand] --> I
```

| File | Job |
| --- | --- |
| `fish.ts` | seasons, sizes, prices, legal length; no picture |
| `fight.ts` | reel while it rests, give line while it runs |
| `paint.ts` | a fish from its shape and colours |
