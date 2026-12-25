# districts/ayasofya — Hagia Sophia Square

The postcard square between the two great mosques: Hagia Sophia with its tombs and forecourt, the bath of Hürrem, the cistern under the
street, the fountain of Ahmed III, the timber houses of Soğukçeşme and the Million. The piece has no neighbourhoods of its own; the
ordinary houses around it take their style from `sultanahmet`, `cagaloglu` and `topkapi-palace`.

```mermaid
flowchart LR
  J[district.json<br/>places, people, props, beads] --> G[game]
  L[landmarks/*.ts<br/>8 landmarks] --> G
  P[landmarks/parts/<br/>walls, body, dome, cistern hall] --> L
  K[kit/ottoman, kit/houses] --> L & P
  M[(map parts of Hagia Sophia<br/>plan and heights)] -. measured .-> P
```

| File | Content |
| --- | --- |
| `district.json` | landmarks with clear zones and terrain, 9 places, props, people, vehicles, 5 beads |
| [`landmarks/`](landmarks/README.md) | the landmarks and what is where |
| `landmarks.test.ts` | every landmark at three levels: triangles, size, loose parts, height and radius |

## Sources of the measurements

- Hagia Sophia: plan and heights of the building parts in OpenStreetMap (body 75 x 77 m, buttress towers 36 m, piers of the west front 12 m,
  drum 40 to 46 m, minaret balconies 50 m), dome 33 m wide and 55.6 m high from the literature.
- Cistern: 138 x 64.6 m, 336 columns in 12 rows of 28, 9 m high (encyclopaedic). Its exact position under the houses is an assumption:
  the entrance house is at the place of the map, the hall runs from there to the north-west along the street.
- Everything else: footprints of the map; heights of the tombs 16 to 17 m from the map.

## Known gaps

- The inside of Hagia Sophia is a room of its own: `src/content/interiors/mosque-ayasofya`, reached through the main gate (`live` in `ayasofya.ts`).
- The cistern is a hall below the terrain, not an interior of `src/content/interiors`. `live` in `yerebatan-sarnici.ts` leads down and up.
- No photographs could be opened while this was built (Wikimedia limited all requests): colours come from general knowledge.
- Wire fences round the precinct come from the map barriers; iron railings would be right, but a landmark cannot clear a barrier.

## Traps

- The clear polygon of `ayasofya-avlusu` also takes trees: it keeps the view from the pool to the dome and to the ablution fountain open.
- The ground north of the church is cut 7 m deep. `retainingWall` stands on the edge of the narrow terrain patch; move both together.
