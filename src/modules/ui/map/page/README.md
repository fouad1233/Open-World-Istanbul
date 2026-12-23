# page — the big map

```mermaid
flowchart LR
  I[mouse, touch, keys, gamepad] --> P[map-page.ts] --> M[motion.ts<br/>pan, zoom, flight, drift]
  M --> D[painter.ts<br/>tiles, veil, route, badges, names]
  S[search-box.ts] & L[district-list.ts] -->|fly there| M
  F[filters.ts<br/>kinds with counts] --> D
  P --> C[card.ts<br/>name, way, taxi]
```

- Click or confirm: sets the waypoint and opens the card; again on the marker: removes it; on a joined badge: zooms in.
- While the map itself has the focus the input context is `map` (arrows, WASD and stick move it). The D-pad leaves it for the panels.
- Nothing is drawn while nothing changes.
