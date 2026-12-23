# debug — the developer panel (F3)

```mermaid
flowchart LR
  M["any module<br/>ctx.debug.value / slider / toggle / action"] --> I[ItemList<br/>groups, filter]
  K["window.owi<br/>reports, logs"] --> T[ModuleTable] & L[LogList]
  P[places.ts<br/>coordinates, names] --> B[TeleportBox] -->|"player.teleport under loading.during"| W[world]
  I & T & L & B --> F[F3 panel, 5 times per second while open]
```

| File | Job |
| --- | --- |
| `index.ts` | panel, frame rate label (setting `showFps`) |
| `sections.ts` | live items, module table, log |
| `teleport.ts`, `places.ts` | "Galata", "kiz kulesi", `41.0256 28.9741` or a map link; the position below copies itself on a click |

- Module table: failed modules first, then by milliseconds per frame; yellow = above the budget of 0.5 ms; the reason is in the tooltip.
- `?debug` opens the panel at the start. The panel does not pause the game, and keys typed into it do not reach the game.
- English only: a tool for developers.
