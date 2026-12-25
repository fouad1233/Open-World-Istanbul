# models — from model data to the scene

`ModelData` (made by `ModelBuilder`) becomes three.js objects with the shared materials. The module decides how it is drawn with
as few draw calls as possible.

```mermaid
flowchart TB
  D[ModelData] --> A[asset.ts<br/>one per key, counted users]
  A --> ME[merge.ts<br/>all nodes → one mesh per render class]
  A --> SA[signGeometry of @kit/render<br/>all signs → one mesh]
  A -->|"instantiate(key, data)"| I[Group + nodes + skinned meshes]
  A -->|"instanced(key, data, matrices)"| S[Group + instanced meshes, frozen]
  P[rigid-pose.ts<br/>node matrices → bone texture] --> I
  L[model-lights.ts] -->|optional| LS[(lights service)]
  I & S --> L
```

## Draw calls

A car with four wheels, five doors and three render classes would cost 20 calls. Here every vertex knows the number of its node and
the vertex shader moves it (rigid skinning), so any model costs **one call per render class plus one for all its signs**: at most 6.
`node('door.left').rotation.y = 0.9` works as if the door were its own object; `visible = false` hides a part; things can be
attached to a node with `add`.

Parts repeated with `b.instances` are copied into the same meshes up to 30,000 triangles in all; bigger ones keep their own instanced call.

A static model wider than 80 m is cut into squares of 48 m or more per heavy class (`@kit/render/blocks.ts`): they share their vertices, and only the squares in view are drawn.

## Good to know

- **Key:** the first call with a key decides the geometry, later calls ignore `data`; pass a function so it is not even built. Put
  everything that changes the shape into the key: `sedan-a/lod1/taxi`.
- Geometry without users stays in memory up to 64 MB, then the oldest goes. F3 → *Models* shows the numbers.
- `instantiate` is for things that move. The caller moves `root`; if it will never move again set `root.matrixAutoUpdate = false`.
- `instanced`: set the place of `root` before you add it to the scene. In the first frame after that it is frozen; a later move needs
  `root.updateMatrix()`. `{ colors }` gives every copy its own paint (rows of parked cars).
- **Lights** of a model (`b.light`) are registered when it enters the scene and follow it. `setLights?.(false)` for a parked car.
- **Always call `dispose()`.** The materials are shared for ever and the renderer keeps its data for a mesh until `mesh.dispose()`
  is called; removing it from the scene is not enough. The same is true for meshes you create yourself.
- Signs sit on the model, not on its nodes: a number plate does not swing with the tailgate.

| File | Purpose |
| --- | --- |
| `model-system.ts` | the service: cache, instances, copies |
| `asset.ts` | GPU data of one model |
| `merge.ts` | joining nodes and repeated parts |
| `rigid-pose.ts` | node matrices for the vertex shader |
| `model-lights.ts` | static and following lights |
