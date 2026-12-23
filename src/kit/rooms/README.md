# kit/rooms — what the public rooms share

Helpers for shops, tea houses, restaurants and other rooms of `content/interiors`: sell over the counter, sit on a bench, listen to the band.

```mermaid
flowchart LR
  S[sell.ts<br/>dialog, price, backpack] --> I[content/interiors/*]
  B[seats.ts<br/>benches, pose, worldYaw] --> I
  M["music/<br/>playMusic(ctx, room, 'fasil' | 'oud' | 'gramophone', at)"] --> I
  K[kit/music] --> M
```

| File | |
| --- | --- |
| `sell.ts` | `sell(ctx, { speaker, greeting, more, goods })`: at most five items, until the customer has enough |
| `seats.ts` | `benches`: seats without a table, announced to the `spots` service while the player is inside; `pose`: hold the player for some seconds (haircut, massage) |
| [`music/`](music/README.md) | endless original music from one place of the room |

Rules: imports only `@contracts`, `@core` and `@kit`; helpers take the `GameContext` as an argument. Furniture lives in the interiors module, small things in `kit/props`.
