# loading — one cover for every wait

The land around the Bosphorus as a line drawing. While the game starts, the bar is the ferry from Eminönü to Kadıköy; fast travel draws the way from here to there.

```mermaid
flowchart LR
  B["kernel:progress, kernel:ready"] --> L[index.ts<br/>loading service]
  T["any module<br/>loading.during(work, { title, from, to })"] --> L
  L --> P[progress.ts<br/>real or estimated, never backwards] --> S[screen.ts<br/>map, way, tip, percent]
  R[route.ts<br/>way and part of the map] --> S
  C[coast.ts<br/>OSM coast] --> S
  I[tips.ts] --> S
  L -->|"visible = false"| M[menus opens the start screen]
```

- At the start the cover stays until the city around the player is ready (`world.isReady`), at most 60 s after the modules have started. While shaders are missing and still arrive (`render.compiling`) it stays longer, at most four minutes: a slow card needs longest for the ground and the sky, and without them the city stands in black.
- It also stays while the card is measured (`PACE.measuring`, see *The right picture for a card* in the README of `render`), and says so: only the first start takes that long. The card can only be measured with the street, so the patience is renewed until that stands; from then on the search has 90 s after the last new shader. Four minutes are the limit here too.
- "Ready" means twelve calm pictures in a row, or five calm seconds with at least three pictures: a slow computer does not wait for twelve pictures of three seconds.
- `during` keeps the cover at least 0.9 s, passes results and errors on, and may be nested.
- `?shot` and `?play` start without the cover.
- `coast.ts` was made from the OSM coastline with shapely: lines merged to polygons, jetties narrower than 60 m removed, simplified to 9 m, rounded to 10 m (ODbL, credited in the menu).
