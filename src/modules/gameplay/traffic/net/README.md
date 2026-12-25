# net — the road graph as a driver sees it

```mermaid
flowchart LR
  R[(roads: edges, nodes)] --> E["edge-line.ts<br/>smooth centreline, speed for every bend"]
  E --> N["net.ts: Arc<br/>lanes, limits, rank, where the junction begins"]
  N --> T["turn.ts<br/>curve from lane to lane"] --> C["clash<br/>where two curves share the road"]
```

- **Arc** = one direction of one edge: `edge * 2`, `+ 1` against the points.
- `s` = metres along the arc, `u` = metres to the right of the centreline in the direction of travel. Somebody who comes the other way has `u` and `s` mirrored.
- `cutIn`, `cutOut`: the part of the arc that belongs to the junction. A `Turn` bridges it.
- Lanes at a fork: `lanesFor` shares them out from left to right, so that nobody has to cross.
- `into(node)` finds arriving one-way streets through the spatial grid: `roads.exits` does not list them.

Everything is built on first use and kept; a neighbourhood has some hundred arcs.
