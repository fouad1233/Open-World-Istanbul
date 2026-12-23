# worlds — world definitions

```mermaid
flowchart LR
  ground[ground.json<br/>ground classes] --> geo[tools/geo] & kit["@kit/world"]
  ist[istanbul/world.json<br/>centre, border, spawn point] --> geo & world[world module]
  next[ankara/world.json ...] -. the next city .-> geo
```

A new city = a new folder. Every world uses its own local metre axes; its compiled files are in `public/worlds/<id>/`.
The row order of `ground.json` is written into tile files: add only **at the end**.
