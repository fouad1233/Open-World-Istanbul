# kit/model — the modelling language

Every building, vehicle and prop is drawn in code with `ModelBuilder`. The result is plain data (`ModelData`); the same code runs in the game,
in workers, in tests and in the viewer.

```mermaid
flowchart LR
  A["build(b, { lod })"] --> B[ModelBuilder<br/>material + transform state] --> C[MeshBuffer<br/>one draw per class] --> D[ModelData]
  D --> E[kit/render: scene]
  D --> F[physics: collision]
  D --> G[lights, anchors, signs]
```

## Frame

- Metres, radians. +X right, +Y up, **−Z front**. A model stands on the ground (y = 0), centred.
- Every primitive is drawn in the current frame **on top of y = 0, centred in x and z**. Move it with `{ x, y, z, ry }` or `b.at(...)`.
- `ring` items start at the front and look outwards. The outer face of `wall` lies at z = 0 and looks to −Z, the thickness goes inwards; `openings.x` is measured from the **left end seen from outside**.
- Write `lathe` and `sweep` profiles from bottom to top and the faces look outwards. In a `sweep` profile x = right of the direction of travel; a path that runs counter-clockwise seen from above puts it outside.

## Summary

```ts
b.mat('limestone')                         // material; b.mat('plaster', '#c98f5a') tinted
b.box(w, h, d, { bevel: .02, skip: 'b' })  // skip: t b l r f k (k = back)
b.cylinder(r, h, { top: r2, segments: 24 }).cone(r, h).sphere(r).dome(r, { rise: r * .8, ribs: 16 }).torus(R, r)
b.lathe([[1, 0], [.8, 2], [0, 3]])         // turned body: minaret, dome, vase
b.extrude([[x, z], ...], h, { holes })     // prism over a plan
b.sweep([[0, 0], [.2, .1], [0, .3]], path, { closed: true })   // moulding, railing, kerb
b.tube(path, r).cable(a, b, sag, r)
b.loft([{ z: -2, outline }, { z: 0, outline }, ...])           // hull: car, boat, plane
b.wall(8, 3.2, .25, [{ x: 2, y: .9, w: 1.2, h: 1.6, shape: 'round' }], { glass: 'window', frame: 'white' })
b.arch(3, 5, 1, { shape: 'pointed', pier: .8, top: 1 }).stairs(3, .16, .3, 10).roof('hip', 10, 8, 3, { overhang: .5 })
b.at(0, 12, 0, b => b.dome(6))             // sub-frame; b.at({ ry: Math.PI / 2, s: 1.2 }, fn)
b.repeat(5, [3, 0, 0], (b, i) => ...).ring(8, 6, (b, i) => b.cylinder(.3, 4)).mirrorX((b, side) => ...)
b.instances([{ x, z, ry }, ...], b => column(b))   // many copies of one part: a single geometry
b.node('door.left', [-.7, .9, 0], b => ...) // moving part
if (b.detail) { ... }                      // detail that is only visible from near
b.sign('LEZZET DURAĞI', 3, .6, { y: 3, z: -.1, background: '#8c1f1f', color: '#fff', glow: 1 })
b.light([0, 5, 0], { color: '#ffd9a0', intensity: 150, range: 18, when: 'night' }).anchor('door.main', [0, 0, -4])
b.solid(b => ...)                          // the triangles inside become the collision surface; cheaper: b.collideBox(w, h, d)
```

## Levels of detail

| lod | Distance | Expectation |
| --- | --- | --- |
| 0 | 0–150 m | `b.detail` is on; window depth, mouldings, railings |
| 1 | 150–900 m | no small parts, `segments` drop by themselves |
| 2 | horizon | silhouette only, < 1500 triangles |

To see it: `npm run -s shot -- model <file.ts> --views front-right,front,top,eye-front [--lod 1] [--night]`, then **look** at the PNG.

| File | Purpose |
| --- | --- |
| `model-builder.ts` | the public class: one short method per call; adds the call to every error |
| `pen.ts` | state (frame, material, tint) and the only place that writes vertices |
| `buffers.ts`, `soup.ts` | growing typed arrays, welding, creased normals |
| `flat.ts`, `solids.ts`, `lofts.ts` | faces; blocks and turned bodies; prisms, sweeps, tubes, lofts |
| `walls.ts`, `architecture.ts` | walls with openings, arches; roofs, stairs |
| `structure.ts` | nodes, instances, collision, lights, anchors, signs, the finished data |
| `geometry2d.ts`, `matrix.ts`, `helpers.ts`, `errors.ts` | outlines; transforms; vectors and colours; messages |
