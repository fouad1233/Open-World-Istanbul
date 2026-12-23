# styles — the design system

```mermaid
flowchart LR
  T[tokens.css<br/>font, colours, sizes] --> L[layout.css<br/>layers, docks, touch and portrait]
  T --> C[controls.css<br/>panel, button, key cap, focus ring]
  T --> I[icons.css<br/>masks in the text colour]
```

Accent: *erguvan*, the pink of the Judas trees on the Bosphorus slopes in April. Nothing in the city (sea, sky, street lamps, taxis) has this hue,
so it always reads as "interface". Blue `--ui-plate` belongs to street names only: they look like the enamel plates on the walls.

Everything here is in the cascade layer `ui`: plain rules of a module always win over it, whichever file the browser gets first.
