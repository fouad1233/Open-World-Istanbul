# street — which shop stands where

```mermaid
flowchart LR
  P[places of the map] --> A[assign.ts]
  S[slots of the facade] --> A
  M["mix.ts<br/>quarter → weights"] --> A
  T["trades.ts<br/>looks, boards, words"] --> A
  A --> Shop["Shop: trade, name, colours, hours, door"]
```

| File | Job |
| --- | --- |
| `assign.ts` | matches places of the map to the nearest front (within 9 m), fills the rest, joins two fronts to one wide shop |
| `mix.ts` | character of a quarter by the names of its neighbourhoods, and its trades with weights |
| `trades.ts` | look of every kind of shop in `content/shops`, and the street trades that have no counter for the player |

A new kind of shop: add an entry to `LOOKS` (the test names the missing ones) and a weight in `mix.ts`. Names must be invented, never brands.
