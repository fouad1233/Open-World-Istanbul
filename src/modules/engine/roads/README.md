# roads — road graph, routes and traffic lights

Provides `roads` ([`RoadGraphService`](../../../contracts/world.ts) with additions in [`ext/roads.ts`](../../../contracts/ext/roads.ts)) and `signals` (`SignalService`).
It draws nothing: `streets` paints the roads, street furniture shows the lights.

```mermaid
flowchart LR
  F[(roads.owc)] --> O["jobs/open.ts (worker)<br/>graph/build.ts"] --> A[(RoadArrays<br/>typed arrays)]
  L[(data/lights.json)] --> O
  A --> G["graph/road-graph.ts<br/>edge, exits, sample, nearest"]
  A --> T["jobs/landmarks.ts (worker, after the start)"] --> R
  G --> R[routing/router.ts<br/>route]
  G --> S[signals/signal-box.ts]
  C[ctx.time.elapsed] --> S
  G & R --> P{{roads}}
  S --> P & Q{{signals}}
```

| Folder | Job |
| --- | --- |
| [`graph/`](graph/README.md) | arrays, spatial grid, lanes, nearest road |
| [`routing/`](routing/README.md) | A* with landmarks, costs |
| [`signals/`](signals/README.md) | junctions, phases, posts |
| [`jobs/`](jobs/README.md) | the two workers |
| `data/lights.json` | x, z of every traffic light on the OSM map. `roads.owc` marks only those that stand on a junction; the others are cut in while loading. Delete it when the map compiler does that |

## Good to know

- Edge numbers belong to one version of the map: never save them.
- `exits(node)` = legal by car, plus paths. `exits(node, 'foot')` also goes against one-way streets.
- Lane 0 lies beside the centreline, on one-way streets it is the left one. Lanes are as wide as the painted ones; narrow service roads have two lanes of 1.6 m, so two cars do not pass there without slowing down.
- `nearest` with `y` tells a bridge from the road below. Without it a tunnel has to be 4 m closer than a road on the surface.
- `signal(edge, direction)` is the light at the far end. `signals.approach` also says where the stop line is and how long the colour lasts. `signals.crossing(x, z)` is the light for somebody who stands at a zebra.
- `signals.postsNear(x, z, r)` lists the posts, `signals.car(post)` and `signals.walk(post)` their colours. `yaw` fits the models of `kit/props/street/signals.ts`.

Measured on the map from Küçükçekmece to Gebze (357,000 edges; Node, shared machine): opening 0.25 s + tables 0.75 s in the worker, side by side with the far city, 56 MB. The landmark tables, 35 MB and about 7 s of worker time, start 12 s after all modules run: in the first seconds the tiles need every worker.
A route across the city takes 4 ms of CPU (median), 10 ms (90 %), 20 ms at worst.

**Debugging:** F3 → World → roads, last route. `npx vitest run src/modules/engine/roads` checks the real file: lanes, nearest road, routes against Dijkstra, lights.
