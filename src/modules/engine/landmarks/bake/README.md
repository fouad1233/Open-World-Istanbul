# landmarks/bake — model data made ready for the main thread

`threads.ts` takes the slender things out of a silhouette: middle lines for `scene/threads.ts`, and for every vertex the way to its middle line.

Pure functions on `ModelData`; they run in the worker and in tests.

```mermaid
flowchart LR
  B[builders.ts<br/>loads the landmark file] --> M[ModelData] --> F[flatten.ts<br/>one mesh per class]
  F --> C[colliders.ts<br/>pieces of 1200 triangles]
  F --> E[feet.ts<br/>where it stands, walls below the ground]
  F --> O[coarse.ts<br/>a few hundred triangles]
  C & E & O --> T[transfer.ts<br/>buffers to move]
```

`coarsen` gives every connected body of the model its own grid of at most 3 × 5 × 3 cells and moves the vertices of a cell to its outermost one. So a minaret stays a thin tower, a dome a
dome, and corners stay where they are; bodies smaller than 1/20 of the model (at least 1.6 m) disappear. Trap: a silhouette drawn as one welded body keeps less of its shape than one made of several.
