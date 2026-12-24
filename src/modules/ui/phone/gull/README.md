# gull — the game on the phone

A gull follows the ferry and catches simits: hold = climb, let go = glide.

```mermaid
flowchart LR
  F[finger, space key] -->|climb| S[sim.ts<br/>gull, simits, crows, kites, tea]
  S -->|positions| D[draw.ts<br/>canvas]
  S -->|score, lives| A[apps/gull.ts<br/>best score, start screen]
```

| File | Job |
| --- | --- |
| `sim.ts` | rules, no DOM; one unit = height of the picture (tested in `../phone.test.ts`) |
| `draw.ts` | paints a moment of the simulation |

Five simits in a row are worth double, ten three times as much; a glass of tea adds one point to each for seven seconds.
