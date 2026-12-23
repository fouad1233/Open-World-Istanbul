# inventory/panel — the backpack on the screen

A sheet on the right (from below on phones). The game is not paused: the player is seen eating beside it.

```mermaid
flowchart LR
  E[inventory:changed, equipped] --> D[backpack-panel.ts<br/>tabs, tiles, detail]
  C[categories.ts<br/>groups, order, words on the button] --> D
  M[meters.ts<br/>health, fullness, energy + preview] --> D
  D -->|use, drop, throwAway| I[inventory service]
  F[ui focus navigation] -->|focus = choice| D
```

| Key | Does |
| --- | --- |
| arrows, WASD, D-pad | choose |
| Enter, A | main action (eat, take in hand, give, bin) |
| Q, E | previous, next tab |
| X · C | lay down · throw away |
| I, Escape, B | close |

A mouse click or a tap only chooses; a double click uses. `event.detail === 0` tells keyboard and gamepad apart from a pointer.
