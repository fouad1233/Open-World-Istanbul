# panels

Small windows at the side of the screen; the room stays visible.

```mermaid
flowchart LR
  D[dom.ts SidePanel, button, slider] --> K[kitchen-panel] & W[wardrobe-panel] & G[garage-panel]
  O[outfits.ts lists] --> W
  F[fade.ts] --> I[Interiors enter, leave]
```

`panels.css` holds all styles, prefix `owi-home`. A panel owns the `ui` input context while it is open and gives it back when it closes.
