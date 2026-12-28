# content/rail — rail lines

One file per line (`RailLineDef` in `src/contracts/content.ts`): name, colour, vehicle, timetable and the OSM relations its tracks come from.
The map compiler joins them into tracks with heights and stations; the game reads the result from `rails.owc`.

```mermaid
flowchart LR
  J["id.json<br/>osm: r2962729, r151819"] --> P["tools/geo<br/>pack.py, join.py"] --> O[(rails.owc)] --> D["@kit/world openRails()"] --> G[trains]
  J -- vehicle, headway, top speed --> G
```

- `osm`: one relation per direction. The first half of the list is the way out, the second half the way back; several relations of one direction are joined in order (`m7`). A single relation means that both directions share the track (`teleferik-*`) or that the line is a circle (`t3`).
- `vehicle`: folder in `src/content/vehicles`. A vehicle that does not exist yet must not stop the line: choose another one of the same `kind`.
- After a change: `OWI_WORLD=istanbul-east python tools/geo/join.py --rails <id>` (seconds) and `python tools/geo/validate.py`.
- Lines end where the map ends: M2 at Darüşşafaka, M5 at Necip Fazıl, Marmaray at Darıca, one stop before Gebze. M4 is whole, from Kadıköy to Sabiha Gökçen Airport.
