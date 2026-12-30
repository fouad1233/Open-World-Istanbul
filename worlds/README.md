# worlds — world definitions

```mermaid
flowchart LR
  ground[ground.json<br/>ground classes] --> geo[tools/geo] & kit["@kit/world"]
  ist[istanbul/world.json<br/>centre, border, spawn point] --> geo & world[world module]
  pieces[istanbul/pieces.json<br/>100 district pieces and their borders] --> districts[content/districts] & atlas[tools/atlas]
  next[ankara/world.json ...] -. the next city .-> geo
```

A new city = a new folder. Every world uses its own local metre axes; its compiled files are in `public/worlds/<id>/`.
`istanbul/pieces.json` divides the city into 100 district pieces. Each names its real neighbourhoods (every neighbourhood belongs to exactly one piece),
its borders to other pieces, a point of interest to start from, its character and the landmarks to build. A piece with an empty `neighbourhoods` list only adds landmarks (bridges, land walls, the airport).

The row order of `ground.json` is written into tile files: add only **at the end**.
`istanbul/measured.json`: what somebody measured on the spot and OpenStreetMap has wrong: `widths` of roads by way id, `points` of streets that lie elsewhere, `paving` of corners and mouths. Read by the map compiler; widths and points also by the roads module. `istanbul-gtu/`: only the campus of GTÜ, a small world in the same frame for `tools/geo/graft.py`.
