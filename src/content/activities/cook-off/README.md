# cook-off

A theme a day, one dish from the backpack, three judges. Dishes that come out of a stove or an oven count as home-made.

```mermaid
flowchart LR
  B[(inventory)] --> I[index.ts<br/>dish, score cards] --> F["activity:feat contest-won"]
  J[jury.ts<br/>themes, taste] --> I
```

| File | Job |
| --- | --- |
| `jury.ts` | themes and verdicts |

Hook for other modules: listen to `activity:feat` with `feat: contest-won`.
