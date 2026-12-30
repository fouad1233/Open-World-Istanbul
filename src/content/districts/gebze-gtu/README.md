# districts/gebze-gtu — Gebze Technical University

The campus of Gebze Teknik Üniversitesi (GTÜ), 1.73 km² between the D-100 and the industry of Gebze, cut in two by the Marmaray railway: old farm-school houses under
red tiles and pines in the north, faculties of glass, brick and white stone around the library in the south, an olive grove, a pond, blue cycle lanes.

```mermaid
flowchart LR
  O[OpenStreetMap<br/>115 ground plans] --> J[district.json<br/>places, people, props, 80 corrected buildings]
  F[film, photographs, drawings,<br/>official campus map] --> L[landmarks/*.ts<br/>65 landmarks]
  P[landmarks/parts<br/>walls, facades, bodies, roofs] --> L
  J --> W[world, landmarks, npcs, street-props]
  L --> W
  T[landmarks.test.ts] -. every landmark, three levels .-> L
```

| File | Content |
| --- | --- |
| `district.json` | landmarks with their ground levelled, places, props, students, vehicles, 5 beads, floors, fronts and roofs of the buildings that have no own model |
| [`landmarks/`](landmarks/README.md) | the landmarks: what is where, and how sure its look is |
| [`landmarks/parts/`](landmarks/parts/README.md) | the set of parts all campus buildings are made of |
| `landmarks.test.ts` | every landmark at three levels: triangles, size, loose parts |

## To see it

The piece lies east of the world of today (29.18° E). Until the map reaches Gebze the campus lives in a small world of its own in the same frame, so every position is
final: `worlds/gtu/world.json` with the bounds 40.795–40.825 N, 29.335–29.380 E, then every step of [`tools/geo`](../../../../tools/geo/README.md) with `OWI_WORLD=gtu`,
and the result in the place of `public/worlds/istanbul` of a private tree. Lines of `src/content/rail` that do not touch the box have to be left out in `pack.py`.

## Sources

- **Ground plans, positions, headings:** OpenStreetMap (state of 2026), outlines simplified by at most 0.4 m; projections under 1.5 m left out.
- **Official campus map 2026** (gtu.edu.tr, 90 numbered places): form, roof and colour of every building.
- **Photographs, only looked at:** pages of the university (gates, rectorate, café, dormitory, foreign languages, underpass), presentation of the computer engineers,
  Sefercik et al. 2021 "UAV-based 3D virtual tour creation" (library, basic sciences, chemistry, biology), Kent Akademisi 2021 (two aerial views), donanimhaber June 2026
  (engineering with its solar roof), one photograph of the congress centre by the owner of the game.
- **Film of the owner of the game**, 30 December 2026, a walk from the main gate to the stationer and on to the computer engineers (stays private): gate, forecourt, wall along the street,
  northern buildings, their garden. The path of the camera was solved and set on the corners of OpenStreetMap: errors under 0.4 m, heights to about 0.2 m.
- **Drawings:** aerospace faculty (gtu.edu.tr, renderings of the architects); Hünkâr fountain from the measured drawings in "Gebze Çeşmeleri".
- **Heights** are counted from the storeys (3.4–3.9 m), not measured, except where the film shows the building: main gate (tower 15.2 m, guard house 4.2 m, canopy 2.7–3.5 m), computer engineering
  (parapet 14.2 m, storeys 4.4 m, windows 1.75 m square in pairs 2.5 m apart, slabs of the square 30 cm, light bands every 4.5 m) and the northern buildings.

## Known gaps

- No photograph was found of the mosque, business, electronics and civil engineering, the lecture halls, the refectory, architecture blocks K and U and the station: their
  faces follow the drawn campus map and may differ in detail. The north side of the congress centre is taken to be like its south side.
- The place of the Hünkâr fountain is a guess: the literature names 2257. Sokak in Çayırova, the map does not show it.
- The emblem of the university, a butterfly, is left out everywhere. Shops on the campus have invented names.
- The underpass follows a film made on the spot in December 2026 (tunnel 12.25 x 25.8 m, board 13.3 x 1.93 m, measured from six pictures with 0.6 px rest). Its floor falls a third of a metre
  to the middle instead of 1.15 m to the southern mouth, because the sea of the game lies at y = 0 and a bus has to get out again. The northern ramp has the true gradient; the southern one climbs to the junction of the map and is steeper than in the film.
- The stream lies on a level of its own (`landmarks/parts/stream-line.ts`), because the ground of the map goes up and down by metres along it. Only the stretch below the road bridge was filmed; the rest has the same bed.
- The blue cycle lanes lie on heights baked from the compiled map (`landmarks/parts/make-lanes.mjs`): run the script again when the map or a `terrain` patch changes,
  otherwise they float or sink by the difference. A ground class for cycle lanes in the map compiler would make them unnecessary.
- The refectory opens the common `eatery` room; computer engineering has a room of its own ([`gtu-bilgisayar`](../../interiors/gtu-bilgisayar/README.md)); library, the other faculties and mosque cannot be entered yet.
- Computer engineering: the back and the southern side are not on the film; they repeat the front and the northern side.
- Seen in the game: library, main gate, computer engineering, rectorate, congress centre, aerospace hall, station, café, pond, one view from the air, the library at night.
  The other landmarks were checked as models only (form, budget, collision mesh), not walked through.
