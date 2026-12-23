# loading — one cover for every wait

The land around the Bosphorus as a line drawing. While the game starts, the bar is the ferry from Eminönü to Kadıköy; fast travel draws the way from here to there.

```mermaid
flowchart LR
  B["kernel:progress, kernel:ready"] --> L[index.ts<br/>loading service]
  T["any module<br/>loading.during(work, { title, from, to })"] --> L
  L --> P[progress.ts<br/>real or estimated, never backwards] --> S[screen.ts<br/>map, way, tip, percent]
  R[route.ts<br/>way and part of the map] --> S
  C[coast.ts<br/>OSM coast, 7 kB] --> S
  I[tips.ts] --> S
  L -->|"visible = false"| M[menus opens the start screen]
```

- At the start the cover stays until the city around the player is ready (`world.isReady`), at most 40 s.
- `during` keeps the cover at least 0.9 s, passes results and errors on, and may be nested.
- `?shot` and `?play` start without the cover.
- `coast.ts` was made from the OSM coastline with shapely: lines merged to polygons, simplified to 28 m, rounded to 10 m (ODbL, credited in the menu).
- Debugging: scene `travel` of the preview page; without `play` in its address the page also shows the start cover.
