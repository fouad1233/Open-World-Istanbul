# src — the game

```mermaid
flowchart TB
  main[main.ts + app] --> core[core<br/>kernel]
  core --> E & G & U
  subgraph modules[modules — pluggable]
    E[engine<br/>picture, world, physics, sound]
    G[gameplay<br/>player, vehicles, people, shops, police]
    U[ui<br/>screen, map, menus]
  end
  subgraph content[content — data and models]
    D[districts] & V[vehicles] & P[characters] & S[shops, items, interiors] & R[radio] & C[cheats, missions]
  end
  kit[kit<br/>modelling language, materials, tiles] --> content & modules
  content --> modules
  contracts[contracts<br/>types] -.-> core & kit & modules & content
```

| Folder | Question it answers |
| --- | --- |
| [`contracts`](contracts/README.md) | Which services, events and types exist? |
| [`core`](core/README.md) | How do modules start, run and stop? |
| [`kit`](kit/README.md) | How do I write a model, which materials are there? |
| `modules/<layer>/<name>` | The code of one feature. Delete the folder: the feature is gone, the game runs |
| `content/<kind>/<name>` | One piece of content: a district, a vehicle, a shop, a radio station... |
| [`app`](app/README.md) | Start-up and screenshot mode |
