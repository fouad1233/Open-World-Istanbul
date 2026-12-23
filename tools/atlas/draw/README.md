# atlas/draw — the city from above

```mermaid
flowchart LR
  T[(map tiles)] --> M[map.mjs<br/>ground, surfaces, buildings by height, bridges, rails, trees] --> C[canvas.mjs<br/>polygons, lines, PNG]
  DB[(atlas.db)] --> L[labels: landmarks, buildings, stations, streets, ids] --> F[font.mjs<br/>letters made of strokes] --> C
```

No browser, no packages: a scanline filler on a twice oversampled buffer and `node:zlib`. Labels are placed by importance and never cover each other. Pink = a landmark of ours with the direction of its front; the cross in the middle = the position that was asked for; blue = OSM ids (`--ids`) and stations.
