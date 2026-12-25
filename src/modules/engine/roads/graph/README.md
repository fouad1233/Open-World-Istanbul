# roads/graph — the network as typed arrays

```mermaid
flowchart LR
  D[RoadData] --> T[turn one-way streets round] --> S[split.ts<br/>a node at every light] --> B["build.ts<br/>lengths, ends, touch, grid"] --> P[parts.ts<br/>connected parts] --> A[(RoadArrays)]
  A --> G[road-graph.ts] --> V[EdgeView<br/>points on demand]
  N[lanes.ts] --> G
```

| File | Job |
| --- | --- |
| `arcs.ts` | arc = edge × 2 + direction; what is legal by car and on foot |
| `build.ts` | everything that is computed once |
| `split.ts` | cuts roads at lights between junctions |
| `parts.ts` | which places can be reached from each other: Tarjan by car, flood fill on foot |
| `lanes.ts` | width and offset of lanes, the same rule as the road paint |
| `road-graph.ts` | lookups. `sample`, `near` and `edgesNear` allocate only their result |
