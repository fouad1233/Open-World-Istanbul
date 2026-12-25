# landmarks/tools — measuring and looking without a browser

A picture from `npm run -s shot` needs one of a few shared browsers. These commands need none: they read the compiled map, build the model in Node and
draw it on the CPU in two to five seconds. Use them for place, heading, size, proportion and silhouette; judge materials and light with `shot`.

```mermaid
flowchart LR
  T[(public/worlds/istanbul)] --> M[map.mjs<br/>buildings, ground, patches, clear zones] --> C[landmark.mjs<br/>names, near, fit, plan, views, lint]
  J[(district.json)] --> I[lint.mjs<br/>tsc, map, content folders] --> C
  L[(landmark file)] -->|vite ssrLoadModule| B[buildModel, flatten] --> C
  C --> R[canvas.mjs<br/>triangles, lines, digits, PNG] --> P[(shots/landmark-*.png)]
```

```bash
alias landmark='node --no-warnings src/modules/engine/landmarks/tools/landmark.mjs'
landmark names galata                              # named and large buildings of a piece of pieces.json
landmark near 41.0085,28.98 --radius 80            # which buildings stand there? numbered picture + list with map ids
landmark near 41.0085,28.98 --district sultanahmet # the same with the props, people, vehicles, places and beads of a district
landmark lint sultanahmet                          # district.json: fields and words by the compiler, ids by the map and the repository
landmark fit w109862851                            # centre, headings, size, ground, rectangle for district.json
landmark plan example-sultanahmet/ayasofya         # model from above on the outlines of the map
landmark views example-sultanahmet/ayasofya --lod 2 --angles front,eye-front-right
```

| Colour in `plan` | Meaning |
| --- | --- |
| blue | the model, light = high |
| violet arrow | front (−Z) |
| red / black outline | building that the clear zones remove / that stays |
| green outline | terrain patch |
