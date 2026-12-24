# galata-bridge — Galata Köprüsü

The bridge between Eminönü and Karaköy: anglers along both railings, the tram in the middle, fish restaurants below the road, four towers at the lifting span. It has no neighbourhoods; the
squares at its ends belong to `eminonu` and `karakoy`.

```mermaid
flowchart LR
  M[(decks and stairs of the map)] -->|measured once| A[landmarks/parts/axis.ts]
  A --> R[parts/road-level.ts<br/>railing, rods, lamps, fishing spots] & L[parts/lower-level.ts<br/>38 dining rooms, stairs, boardwalks] --> B[landmarks/galata-koprusu.ts]
  K["@kit/bridges<br/>lifting span, towers, dining room"] --> B & L
  J[district.json<br/>28 anglers and more, props, boats, places, beads] --> G[game]
  B --> G
  S[streets, rails, traffic] -->|road, paint, tram, cars| G
```

| File | Content |
| --- | --- |
| `district.json` | the landmark, people, props, moored boats, places, beads, the stairs of the map that are replaced (`clear`) |
| `landmarks/` | [the model](landmarks/README.md) |
| `landmarks.test.ts` | the model at three levels against `height`, `radius` and its budget |

**Heights in `district.json`.** People stand on the highest surface at their place, on the bridge that is the road: `y` 0.17 is the sidewalk (0.06 on the Golden Horn side), a negative `y` the restaurant floor 1.3 m above the sea. Props count from
the terrain, here the sea bed: their `y` is up to 40 m.

**Measurements.** Opened 1994, 42 m wide, lifting span about 80 m (encyclopaedic); line, heights, landings and the passage below the road from OpenStreetMap as compiled in the tiles.

**Known gaps.**
- The map lets the road fall to 2–4 m at both ends. Rooms with 2.5 m of headroom fit only in the middle 230 m, so there are 38 instead of about 50, and timber boardwalks (not in reality) lead from the quays to them.
- Two piers of the map stand in the lifting span; the span does not open, because the road of the map cannot move.
- The concrete parapet of the map is hidden inside the railing, therefore the railing is dark between its bars.
- LOD 0 has about 155 K triangles (120 K is the rule): 440 fields of railing and the rooms with tables.
- No photograph could be loaded while it was built (rate limit); shapes come from the kit and from knowledge. The towers are compact stair houses of the kit, not a survey.
- 280 collision boxes instead of 60: walls and glass of 38 rooms, 1 km of railing.

**Debugging:** something floats beside the road: compare `road.at(s)` with the deck of the map; after a new compilation of the map `axis.ts` has to be measured again.
