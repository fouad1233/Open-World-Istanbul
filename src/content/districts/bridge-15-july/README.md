# bridge-15-july — 15 Temmuz Şehitler Köprüsü

The first bridge over the Bosphorus from hillside to hillside: suspended bridge, Ortaköy viaduct, toll portals and the memorial at its Asian end. It has no neighbourhoods; the
streets below belong to `ortakoy` and `beylerbeyi`.

```mermaid
flowchart LR
  M[(road graph of the map)] -->|measured once| X[landmarks/parts/axis.ts]
  X --> B[onbes-temmuz-koprusu.ts] & V[ortakoy-viyadugu.ts] & T[kopru-gecis-sistemi.ts]
  K["@kit/bridges"] --> B & V & T
  S[parts/star-dome.ts] --> H[sehitler-makami.ts]
  J[district.json<br/>places, people, props, beads] --> G[game]
  B & V & T & H --> G
  B -->|live| L[lifts in the towers<br/>light show by hour, switch on the lookout]
```

| File | Content |
| --- | --- |
| `district.json` | four landmarks, both shores under the towers, the memorial park, beads |
| `landmarks/` | [models](landmarks/README.md) |
| `landmarks.test.ts` | every landmark at three levels against `height` and `radius` |

**In the game.** At the inner side of the right-hand leg of each tower stands the porch of a lift: it brings the player to the lookout beside the road, 64 m above the water, with a view to the old city. A cabinet
on the European lookout changes the running lights; otherwise the hour decides (`parts/light-hours.ts`).

**Measurements.** Main span 1,074 m, side spans 231 and 255 m, towers 165 m, road 64 m above the sea (encyclopaedic); deck line, tower feet and star of paving from OpenStreetMap; memorial: five arches, geodesic dome of steel
with 5 cm küfeki stone, 130 m2, star-shaped pool, cypresses (press texts of the opening, 2017).

**Known gaps.** The height of the memorial (8.4 m) and its lattice are estimated: no photograph was available while it was built. 41 cypresses stand for the 250 real ones. The names of the dead are shown as lines, not written.
The piers of the side spans and of the viaduct are those of the `streets` module. Lights on the cables run only while the bridge is at LOD 0; from farther away they shine in still colours.

**Debugging:** something floats beside the road: compare `deck.at(s)` with the road graph; the map may have been compiled again, then `axis.ts` has to be measured again.
