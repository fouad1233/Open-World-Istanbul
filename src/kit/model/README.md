# kit/model — the modelling language

Every building, vehicle and prop is drawn in code with `ModelBuilder`. The result is plain data (`ModelData`); the same code runs in the game,
in workers, in tests and in the viewer.

```mermaid
flowchart LR
  A["build(b, { lod })"] --> B[ModelBuilder<br/>names every mistake] --> S[shape functions] --> P[Pen<br/>material, frame, vertices] --> C[MeshBuffer<br/>one draw per class] --> D[ModelData]
  W[warp, clip] -. draws aside, changes, puts back .-> P
  D --> E[kit/render: scene]
  D --> F[physics: collision]
  D --> G[lights, anchors, signs]
  D --> K[checkModel: tests]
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
b.tube(path, r, { elbow: .3, collar: .12 }).cable(a, b, sag, r) // pipe with round elbows and joints; wire
b.box(w, h, d, { round: .1 })              // soft on all sides: cushion, mirror, appliance
b.loft([{ z: -2, outline }, { z: 0, outline }, ...])           // hull: car, boat, plane; see "Car bodies"
b.wall(8, 3.2, .25, [{ x: 2, y: .9, w: 1.2, h: 1.6, shape: 'round' }], { glass: 'window', frame: 'white' })
b.wall(8, 3.2, .25, [{ x: 2, y: 1, w: 1, h: 1.7, window: { panes: [2, 3], surround: .12, hood: 'flat', shutters: 2.9 } },
                     { x: 5, y: 0, w: 1.4, h: 2.6, door: { style: 'panel', fanlight: .4 } }], { radius: 6 })  // ready units; round wall
b.window(1.2, 1.4, { y: 1 }).door(1, 2.2, { style: 'carved' }) // the same units on a flat face without a hole; one quad at LOD 1
b.arch(3, 5, 1, { shape: 'pointed', pier: .8, top: 1 }).stairs(3, .16, .3, 10).roof('hip', 10, 8, 3, { overhang: .5 })
b.card(w, h, { cross: 3, bend: 1, wave: .1, soft: .7 })        // quads with uv 0..1, both sides: leaves, flags, posters
b.lattice(w, h, { pattern: 'diamond', step: .15, shape: 'pointed' })                 // grille, wooden lattice, pierced marble
b.balustrade(path, { style: 'turned' })    // bars, turned, lattice, glass; { closed, post } for a minaret balcony
b.along(path, 1.5, (b, i) => ...)          // anything at even distances, front to the right of the way
b.rope(path, r, { sag }).chain(path, wire, { sag })
b.text('GÜLHANE', .6, { depth: .08 })      // raised letters, ğüşıöç included; `textWidth` measures a line. Painted text: b.sign
b.greeble('ac').clutter(w, d, { kinds: ['tank', 'solar', 'dish'] })                  // one piece; a scattered roof
b.warp({ taper: .8, twist: .2, lean: [.3, 0], bend: 6 }, b => ...)                   // or (x, y, z) => [x, y, z]; cuts flat faces as needed
b.clip({ at: [0, 3, 0], normal: [0, 1, 0] }, b => ..., { cap: 'brick' })             // takes away what lies in front of the plane; ruins, sections
b.at(0, 12, 0, b => b.dome(6))             // sub-frame; b.at({ ry: Math.PI / 2, s: 1.2 }, fn)
b.repeat(5, [3, 0, 0], (b, i) => ...).ring(8, 6, (b, i) => b.cylinder(.3, 4)).mirrorX((b, side) => ...)
b.instances([{ x, z, ry }, ...], b => column(b))   // many copies of one part: a single geometry
b.node('door.left', [-.7, .9, 0], b => ...) // moving part
if (b.detail) { ... }                      // detail that is only visible from near
b.sign('LEZZET DURAĞI', 3, .6, { y: 3, z: -.1, background: '#8c1f1f', color: '#fff', glow: 1 })
b.light([0, 5, 0], { color: '#ffd9a0', intensity: 150, range: 18, when: 'night' }).anchor('door.main', [0, 0, -4])
b.solid(b => ...)                          // the triangles inside become the collision surface; cheaper: b.collideBox(w, h, d)
```

All of it in one picture: `npm run -s shot -- model src/kit/model/gallery.ts --export openings` (or `solids`, `changes`, `railings`, `equipment`, `car`).

- `wall` has no inner face: rooms are drawn by the interiors, a free-standing wall is a `box` or a `clip`.
- `bend` turns x around an axis at z = `bend`: what is long becomes round. Collision boxes, lights and anchors go along; moving parts (`node`) may not be inside.
- `soft` turns the normals of a card outwards like those of a tree crown: for `leaves` and other foliage materials only.
- `cap` needs closed bodies (`box`, `extrude`, `cylinder` ...); an open one gives a warning.

## Car bodies

```ts
const half = [[0, .2], [.8, .2], [.88, .35], [.9, .6], [.85, .9], [.6, 1.35], [0, 1.4]];   // middle of the floor -> side -> middle of the roof
b.mat('paint').loft([{ z: -2.1, outline: ... }, { z: -.7, outline: half, crease: true }, ...], {
  mirror: true,                            // the other half comes by itself
  between: 4, around: 3,                   // smooth steps added between sections and between corners
  crease: [1, 4],                          // corners that stay sharp along the body: sill, shoulder line
  arches: [{ z: -1.3, y: .32, r: .37 }],   // wheel arches with lining, cut out of both sides
  skin: (band, section) => band === 4 ? 'glass-dark' : undefined,   // other material; null = hole
});
```

Every section has the same number of corners, and corner n means the same line on the body everywhere. At LOD 1 and 2 the extra steps shrink by themselves.

## Mistakes

| Kind | What happens |
| --- | --- |
| NaN, unknown material or colour, too few points, unequal sections, the same node twice | `ModelError`: ``box(2, NaN, 4) at src/content/x/tower.ts:41: h is NaN`` |
| size 0 or below, outline that crosses itself, opening outside its wall, letters without a glyph, too many triangles | the model is built; the text goes to `data.warnings` and, while developing, to the console |

The budget is that of a landmark (120 000 / 15 000 / 1 500); for smaller things pass `buildModel(fn, { budget })`.

A content pack tests its models with the same eye:

```ts
const { problems } = checkModel(buildModel(tower.build, { lod: 0 }), { kind: 'landmark', lod: 0, size: [16.5, 62.6, 16.5] });
expect(problems).toEqual([]);              // finite numbers, triangles, size, floating parts, inside-out bodies, inverted normals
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
| `model-builder.ts` | the public class: one short method per call; adds the call to every error, counts triangles per call |
| `pen.ts` | state (frame, material, tint) and the only place that writes vertices |
| `buffers.ts`, `soup.ts` | growing typed arrays, welding, creased normals |
| `flat.ts`, `solids.ts`, `sweeps.ts`, `loft.ts` | faces; blocks and turned bodies; prisms, mouldings, tubes; car and ship bodies |
| `walls.ts`, `openings.ts`, `architecture.ts` | walls with openings, arches; window and door units; roofs, stairs |
| `panels.ts`, `railings.ts` | cards, lattices; things along a path: balustrades, ropes, chains |
| `letters.ts`, `relief.ts` | table of strokes for every letter; raised text |
| `greebles.ts` | equipment of roofs and back walls |
| `sub-model.ts`, `cut.ts` | drawing aside, `warp`, `clip`; cutting triangles with a plane |
| `structure.ts` | nodes, instances, collision, lights, anchors, signs, the finished data |
| `check-model.ts`, `loose-parts.ts` | the reviewer for tests; parts that touch nothing |
| `gallery.ts` | every call once: sample for the viewer and the tests |
| `geometry2d.ts`, `matrix.ts`, `helpers.ts`, `errors.ts` | outlines; transforms; vectors and colours; messages |

A new shape is a function `(p: Pen, ...)`: collect corners in `p.soup.start()`, end with `p.facets(CREASE_COS)`, add the method to the class and to `src/contracts/builder.ts`, and a use of it to `gallery.ts`.
