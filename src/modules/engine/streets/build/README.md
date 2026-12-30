# streets/build — from map polygons to meshes

Pure functions without three.js: `buildStreets(tile, bridgeWays)` gives buffers for the main thread. About 50 to 130 ms of processor time per tile.

```mermaid
flowchart TB
  R[region.ts<br/>cut polygons with holes along a line] --> D[drape.ts<br/>halve until each piece lies on one terrain triangle]
  L[relief.ts<br/>heights, normals, where the ground is even] --> D
  PL[plan.ts<br/>class raster of 0.5 m, dropped kerbs] --> K[kerbs.ts] & F[fixtures.ts] & M
  D --> B[build.ts: paving] & M[marks.ts<br/>flat things on ground or deck] & ST[stairs.ts]
  M --> P[paint.ts] & F
  LI[line.ts<br/>bends, joints, simplifying] --> K & M & SW[sweep.ts<br/>cross-section along a path] --> BA[barriers.ts] & DE[decks.ts]
  BA & DE --> BO[boxes.ts]
  B & K & ST & DE --> W[buffers.ts] --> C[cells.ts]
```

- **Quay wall** (`quay.ts`): stands on the coastline of the tile (`q.*`), wet and green up to 0.3 m, with a coping that is 5 cm proud of the paving. Bodies meet the wall of `terrain`.
- **Cutting** (`split`): a corner exactly on the line counts as above it, so there are no special cases; crossings are sorted along the line and joined in
  pairs. Halving a tile again and again touches every corner about 14 times, much cheaper than cutting each of 16 384 cells out of the polygon.
- **Even ground** becomes one piece up to 32 m. File heights are rounded to 2 cm, so the limits in `relief.ts` are chosen just above that noise.
- **Right-hand rule:** outlines have the inside on the left, so the street is on the right of a kerb and the air on the right of a deck edge.
- **Stairs:** the height along the stairs is cut into equal risers of about 16.5 cm; a tread is never below the ground. Stairs that turn follow the contour lines.
- **Vertex data** (`data`, 4 bytes): ground = look, seed, kerb paint, light · marks = kind, half width · 50, seed, half length / 25 m · screens = kind · 64 + height / 8 cm, colour · solid = colour, light.

- **Kerbs of a district** (`GroundPatch` in `district.json`): `Plan.paving` tells which outline a place lies in. There every kerb is yellow and white (`PAINT.campus`), `edging.ts` adds the
  kerbs that the map does not know, between a street or a path and growing ground, streets of stone get the look `pavers` and zebra crossings the mark `painted`.
- **Airfields** (`airfield.ts`): runway, taxiway, stand and apron paint and lamps from `airfield.json` of a district pack, clipped to the tile.
