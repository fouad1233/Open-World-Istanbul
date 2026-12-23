# shops/panel

```mermaid
flowchart LR
  G[PanelGuest<br/>site, desk, greeting] --> P[shop-panel.ts<br/>shelf, detail, keys] --> H[haggle-view.ts]
  I[icons.ts] --> P
  D[desk.show] --> C[shop-camera.ts]
```

| Key | | Key | |
| --- | --- | --- | --- |
| arrows, stick | choose | X | buy and eat |
| Enter, A | buy | H | haggle |
| 1-9 | buy at once | F | go inside |
| Q, E | fewer, more | Escape, B | leave |

A finger or the mouse chooses first and buys with the yellow button; a double tap buys at once.
`icons.ts` holds a copy of the palette and the path shorthands of `inventory/icons.ts`, because modules do not import each other; both belong into `@kit` one day.
