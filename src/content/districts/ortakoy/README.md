# ortakoy — Ortaköy

The picture everybody knows: the mosque on the water with the bridge behind it. Around it the pier square with its potato stalls, the burnt mansion with a glass hall inside, and mosque, church
and synagogue within three minutes of each other.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places, props, people, beads] --> W[world, props, characters modules]
  J --> L[landmarks module]
  F[landmarks/*.ts<br/>11 builders] --> L
  T[landmarks.test.ts] -. triangles, size, loose parts .-> F & J
```

| File | Content |
| --- | --- |
| `district.json` | 11 landmarks, 12 places, props, people, taxis, 5 beads, colours of the houses round the square |
| `landmarks/` | the builders, see its README |
| `landmarks.test.ts` | every landmark at all three levels |

**Measurements.** Plans, positions and headings: OpenStreetMap footprints. Ortaköy Mosque: inner dome 12.25 m and the years from encyclopaedic articles; heights (cornice 16.8 m, dome 29 m, minarets
39.4 m) are estimates from the known proportions. Esma Sultan: plan from the map, height estimated. Photographs could not be opened while this was built (image search was rate limited).

**Known gaps**
- St Phocas and the Hüsrev Kethüda Bath have no name in the map. They stand on the footprints that fit the descriptions best (`w580353594`, `w744350131`); check them on the spot.
- St Phocas, the Armenian church, the synagogue hall and the two mansions are kit types with the right plan, not portraits.
- The pier is the deck of the map with a sign; it has no building. Portakal Yokuşu is a place and a road of the map, without own models.
- The bridge and its viaduct belong to `bridge-15-july`.

**Debugging:** `landmark views ortakoy/<landmark>`, `landmark near 41.0472,29.0268 --district ortakoy`; to see the postcard: `shot -- game --at 41.04728,29.02567 --heading 88 --height 1.7`.
