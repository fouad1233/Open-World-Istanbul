# view

What the windows show, painted by code.

```mermaid
flowchart LR
  S[scenes.ts<br/>5 places] --> C[city-parts.ts, strip.ts<br/>CPU painting] -->|worker job| T[far strip, near strip]
  T --> W[window-view.ts<br/>dome: sky, sea, ferries, strips, lit windows]
  G[room-glass.ts] -->|drops, reflection| X[panes]
  L[water-light.ts] --> Y[ceiling of the yali]
```

`InteriorView.scene`: `bosphorus`, `strait`, `golden-horn`, `skyline`, `street`, `none`. The near strip moves against the far one when the head moves. `OWI_PAINT=<folder> npx vitest run src/modules/gameplay/interiors/view` writes the paintings as PPM files.
