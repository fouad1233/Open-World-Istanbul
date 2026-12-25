# landmarks/floor — the ground that landmarks bring

The map knows the terrain, the physics knows the stairs. People, animals and everything that is *placed* ask the map, thousands of times per second,
so a ray is out of the question. Here the collision of a landmark becomes a raster of half metres, once, in a worker.

```mermaid
flowchart LR
  C[collision shapes] --> T[triangles.ts] --> K[columns.ts<br/>what lies above each cell]
  G[ground-under.ts<br/>terrain, 4 m lattice] --> B
  K --> B[bake.ts<br/>room for a body? reachable on foot?<br/>benches out, ledges closed]
  B --> R[(FloorRaster<br/>cm, 8 m squares)] --> F[floors.ts<br/>height, blocked]
  B --> S[seats.ts<br/>steps to sit on] --> SP[(spots)]
  B --> P[(FootPatch<br/>1 byte per m²)] --> N[npcs: ways]
```

| Question | Answer |
| --- | --- |
| What counts as floor? | a surface flatter than 45° with 1.75 m of air, that people coming from under the open sky reach with steps of at most 0.5 m per half metre |
| And the rest? | wall: columns, closed buildings, roofs, benches, and the lower side of a ledge |
| Two floors above each other | the lowest one that is reached: below an arch people walk through it |
| Stairs | the raster holds the steps, `height` answers with a ramp between them; edges stay sharp |
| Sitting | wide stairs without `sit` anchors of their own get up to 40 seats, 1.6 m apart, looking down |
| The player | walks on the physics; same shapes, so the difference is at most one riser |
| Price | 150 landmarks: 6.6 MB if all were loaded (they are not), worker 40 ms each on average, 2 s for the bridges; a question about 0.1 µs |

**Trap:** a court whose gate is narrower than about a metre in the *collision* is closed for people, its ground stays open only where it is the terrain or a slab lower than half a metre.
**Debugging:** F3 → *Landmarks* → *floors, memory*. `floor.test.ts` shows how to bake one shape by hand.
