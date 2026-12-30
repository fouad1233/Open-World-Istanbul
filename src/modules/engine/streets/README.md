# streets — paving, kerbs, paint, bridges, walls

Turns the crisp polygons and lines of a near tile into geometry that lies exactly on the terrain. Everything is built in one worker job; the main
thread only wraps the finished buffers into at most four meshes and adds the colliders. Further away the class raster of the terrain shows the same
streets in the same average colours, so this layer has no `mid` level.

```mermaid
flowchart LR
  subgraph worker["jobs/tile.ts → build/build.ts"]
    direction TB
    T[TileData] --> S[surfaces → drape.ts] --> G[ground]
    T --> K[kerbs.ts] --> G
    T --> ST[stairs.ts] --> G
    T --> D[decks.ts] --> G & SO[solid]
    T --> E[edging.ts<br/>kerbs at lawns, where a district asks] --> G
    K --> F[fixtures.ts<br/>gutters, drains, covers, trenches] --> M[marks]
    T --> P[paint.ts] --> M
    AF[airfield.json of a district] --> A[airfield.ts<br/>runway paint, lamps, slab joints] --> M
    T --> B[barriers.ts] --> SO & SC[screens]
    D --> SC
    Q[quay.ts<br/>wall at the sea] --> SO
    G & SO --> C[cells.ts<br/>colliders per 128 m]
  end
  R[roads service<br/>lanes on bridges] -.-> D
  G --> GM[ground-material.ts]
  M --> MM[marks-material.ts]
  SC --> SM[screens-material.ts]
  SO --> KM["@kit/render 'solid'"]
  C --> PH[physics: static]
```

| File | Job |
| --- | --- |
| `looks.ts` | how every kind of paving looks: colour, texture, repeat, wear. **Change streets here** |
| `ground-material.ts` | paving, asphalt with worn patches and repairs (one surface per pixel: two texture reads), kerb joints and painted kerbs |
| `marks-material.ts` | everything flat on top: paint, tram rails, covers, drains, trenches, oil, studs for the blind |
| `screens-material.ts` | bars, wire mesh and ironwork on flat sheets |
| `noise.ts` | seamless clouds for all three, and the dial for wear |
| `index.ts` | the tile layer, meshes, colliders |
| `build/`, `jobs/` | the worker side: [`build/README.md`](build/README.md) |

## Heights

| | Metres above the terrain |
| --- | --- |
| paving, asphalt | 0.018 |
| bridge deck | 0.032 above its surface in the map: it starts on the road before the bridge and covers it |
| paint and stains | 0.009 above what they lie on |
| sidewalk, traffic island | 0.13 more, down to 0.02 at a zebra crossing |

Bodies stand on the terrain where the paving is flat, and on meshes of this module on sidewalks, stairs and decks. Grass, sand and gravel polygons are
not drawn here: the terrain shows them with edges that grow over.

## Wear and light on asphalt

- **Tyre tracks**: the band beside a lane line (`MARK.lane`, `dashedLane`) knows the lane, so it draws two dark, smooth tracks with the grain of the
  stones and a faint line of oil between them. Against a low sun and under lamps the tracks shine and the crown does not. A street without lane lines gets
  polished patches from the clouds instead. The band ends 2.25 m beside its line (`OIL_REACH`), so the tracks stand 0.76 and 1.90 m from it, a little narrower
  than a real car; the lane left of the first line has none.
- **Repairs**: rounded, ragged, each with an age. Old ones have a wide soft border and no seam.
- **Drying**: `kit/render/weather.ts` dries level ground from its high places; hollows stay dark, puddles go last. The gutter strip stays wet longest.
- **Slider `street wear`** at 0 shows a new street: no tracks, oil or polish. `set=street_wear:0` in a tour gives the picture *without*.
- **Cost**, estimated by hand from the source and not measured, `medium`: ground about 70 operations more on 0.5 M pixels, marks 60 on 0.15 M, weather 6 on
  1.9 M, light through cloth 22 on 0.9 M. Together 75 M operations, 1.3 to 2 % of a picture. One texture read more (the ragged border of trenches), no new texture.

## Good to know

- Paint and sidewalks on bridges: paint comes from `deckMarks` of the tile; without them lanes follow the road graph (`roads`), as the sidewalks always do.
- What a landmark clears (`surfaces`, `roads`) is already missing in the `TileData`, so nothing has to be known about landmarks here.
- Yellow-black kerbs stand at about a quarter of the street corners, red-white ones at a few percent; the choice depends only on the place.
- Zebra ends, corners and trenches are chosen by `hash2` of the world position, so a tile always looks the same.

**Debugging:** F3 → World: time and triangles of the last tile, and a slider for wear. `npm run -s shot -- game --at 41.0369,28.9851 --only render,world,terrain,streets`.

## Airfields

`build/airfield.ts` paints every `src/content/districts/*/airfield.json` onto near tiles, inside the marks mesh: no extra draw call. Slab joints are in the
detail range. Lamps are one quad each (`MARK.lamp`) that the vertex shader turns to the camera; they give no light. Nothing of it shows where the near level of a tile is not loaded.
