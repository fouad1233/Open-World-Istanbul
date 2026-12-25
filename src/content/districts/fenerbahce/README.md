# Fenerbahçe ve Kalamış

Tall garden apartment blocks, wide leafy streets, yellow-navy fans, yachts.

```mermaid
flowchart LR
  D[district.json<br/>style, life, places] --> G[game]
  D --> L0[kadikoy-stadyumu]
  D --> L1[fenerbahce-feneri]
  D --> L2[kalamis-marina]
```

| File | What |
| --- | --- |
| `district.json` | style, life, landmarks, places, props, people, vehicles, beads |
| `landmarks/kadikoy-stadyumu.ts` | stadium preset of the stadium kit, scaled 0.955 to the footprint |
| `landmarks/fenerbahce-feneri.ts` | lighthouse preset on the point |
| `landmarks/kalamis-marina.ts` | moored sailing boats along the map pontoons |
| `landmarks.test.ts` | every landmark at all three levels |

Sources: positions and footprints from the compiled map (`landmark fit`, `near`); looks from general knowledge, no photographs were searched.

Known gaps: The lighthouse position is estimated from the map picture (the map has no lighthouse node). Sailing clubs and the officers' club are map buildings.
