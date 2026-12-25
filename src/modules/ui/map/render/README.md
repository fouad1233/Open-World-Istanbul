# render — the map worker

Draws one tile of 512 x 512 pixels at a time and answers questions. Holds its own copy of the coarse city (about 60 MB), so the main thread does nothing.

```mermaid
flowchart LR
  Q["want: tiles, most urgent first"] --> W[worker.ts]
  W --> G["ground.ts<br/>soft fields cut at one half:<br/>smooth coast, parks, shore glow, hill shading"]
  G --> V["vectors.ts<br/>ferries, houses with shadows,<br/>roads by class, rail lines"]
  N[near.ts<br/>exact footprints, 1 m ground] --> G & V
  I[road-index.ts] --> V & S[streets.ts<br/>names along streets, street list] & R[route.ts<br/>A*, kerb for a taxi]
  P[palette.ts<br/>day, night, widths] --> G & V
  V --> O[ImageBitmap] 
```

- `protocol.ts` lists all messages. A new list of wanted tiles replaces the old one, so nothing is drawn for a view that is gone.
- Colours, first level and least width of every road class: `palette.ts`.
- Everything except `worker.ts` runs in Node and is tested in `../map.test.ts`.
