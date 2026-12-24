# collectibles — hidden things

100 nazar beads that glow and chime, 50 views to photograph, 30 radio cassettes.

```mermaid
flowchart LR
  D[(districts<br/>beads, viewpoints)] --> K[catalogue.ts<br/>100 / 50 / 30, rewards]
  P[places.ts<br/>quays, stairs, parks] --> K --> C[collection.ts<br/>found, hints, save]
  C --> S[scene.ts<br/>model, glow, chime, picking up] --> L[looks.ts]
  C --> G[page.ts<br/>pause menu and phone]
  C -->|collectible:found| N[notifications, statistics]
  E[(photo:taken)] --> S
```

| File | Job |
| --- | --- |
| `places.ts` | our own hiding places, for parts of the city whose districts have none |
| `catalogue.ts` | merges both lists, rewards at 10, 25, 50, 100, prices of hints |
| `collection.ts` | the service |
| `scene.ts` | what is shown within 130 m; a place inside a wall or in the sea is moved to the nearest free ground |
| `looks.ts` | bead, cassette, mark on the pavement, glow |
| `page.ts` | counters and the button for hints |

- A district adds beads in `district.json` (`beads: [{ at, y, hint }]`, `y` over the ground); they push ours off the list, except those already found.
- Views come from `places` of the type `viewpoint`. The prompt or any photograph within 10 m counts.

Debugging: F3, group `collectibles`: found, shown, *take the nearest bead*.
