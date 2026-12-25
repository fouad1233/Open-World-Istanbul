# tools/atlas — where is everything?

One SQLite file made from the map, the content packs and the code. Ask it instead of reading files: an answer is one line per row.

```bash
npm run -s atlas -- help
```

```mermaid
flowchart LR
  T[(map tiles, roads.owc<br/>rails.owc, far.owc)] --> IW[index/world.mjs]
  C[(pieces.json, src/content<br/>src/kit/props)] --> IC[index/content.mjs]
  S[(src/**/*.ts<br/>manifests)] --> IS[index/code.mjs]
  IW & IC & IS --> DB[(build/atlas.db)]
  DB --> ASK[ask/*.mjs] --> CLI[cli.mjs] --> TXT[text or --json]
  DB & T --> DRAW[draw/map.mjs] --> PNG[(PNG)]
  FRESH[db.mjs<br/>what changed? lock, transaction] -.-> IW & IC & IS
```

## Questions

| You want to | Command |
| --- | --- |
| model a building | `building w23236783`, then `footprint w23236783 --heading front`, then `map w23236783 120 --ids` |
| find anything by name | `find sishane`, `find "kiz kul"`, `find levent --type station`, `find ekmek --type shop.` |
| know a spot | `near 41.0256,28.9742 100`, `ground "galata kulesi"`, `near "ortakoy camii" 80 --type road` |
| know a street | `road "istiklal caddesi" taksim` (nearest first when a position follows) |
| build a district | `piece balat` (plan), `district balat` (done, missing) |
| use a service or event | `service world`, `event vehicle:crash`, `module water` |
| find a ready-made part | `kit`, `kit ottoman`, `kit minaret` (with its options), `prop bench` |
| change a file | `who src/kit/ottoman/minaret.ts` |
| check references | `stats` |
| anything else | `sql "select name, height from building where kind = 'mosque' order by area desc limit 5"` |

A position is `41.0086,28.98`, `xz:420,1270` (world metres), an OSM id `w123` / `r123`, or a name in quotes (the best hit of `find`).
Headings are those of `district.json`: 0 = north, clockwise. `~` after a height = estimated, not mapped.

`footprint --heading 303.2` gives the outline in the frame of a model with `headingDeg: 303.2`: origin = area centroid, −Z = front. The letter after a corner describes the edge to the next corner: `D` door, `S` street, `P` party wall.

## Tables

```mermaid
erDiagram
  tile ||--o{ building : holds
  tile ||--o{ place : holds
  tile ||--o{ deck : holds
  neighbourhood ||--o{ building : "lies in"
  neighbourhood ||--o{ place : "lies in"
  neighbourhood ||--o{ road_edge : "lies in"
  building |o--o{ place : "is the address of"
  road |o--o{ road_edge : "consists of"
  road_edge ||--|| road_edge_box : "R-tree"
  rail_line ||--o{ station : stops
  piece ||--o{ piece_border : borders
  piece ||--o{ piece_neighbourhood : covers
  piece ||--o{ piece_wish : wants
  piece |o--o{ district : "is built as"
  district ||--o{ district_neighbourhood : covers
  district ||--o{ landmark : contains
  district ||--o{ district_place : contains
  landmark |o--o{ piece_wish : fulfils
  landmark ||--o{ landmark_clear : "replaces (osm)"
  content ||--o{ content_link : "points at"
  module ||--o{ module_service : "provides, requires, optional"
  service ||--o{ module_service : ""
  module ||--o{ module_event : "emits, listens"
  event ||--o{ module_event : ""
  module |o--o{ job : runs
  code_file ||--o{ code_import : imports
  code_file ||--o{ code_ref : "calls services, events, jobs"
  code_file ||--o{ symbol : exports
  symbol ||--o{ member : has
  thing ||--|| thing_fts : "full text"
```

- `thing` + `thing_fts`: every name of every kind, folded to plain ASCII (`Şişhane` → `sishane`). `find` reads only this.
- `x`, `z` are world metres everywhere. `building.height` is null when the map has none, `estimate` is always there.
- `building` and `place` ids are made of tile and position; `place.id` is the `id` the game gives the same place.
- `neighbourhood` of the plan and of districts is the text `Fatih/Balat Mahallesi` (`neighbourhood.key`), so a wrong name in a manifest is stored and `stats` reports it.
- `content.data` is the pack as JSON without its long parts: `json_extract(data, '$.price')`.

## How it stays true

- Every command compares size and time of the files it depends on, then the hash, and reads again only what differs. A map tile replaces its own rows; content and code tables are made anew from stored facts (0.1 s).
- The three domains (`code`, `content`, `world`) are separate transactions. A domain is built from nothing when its indexer or its tables change.
- One process writes: `build/atlas.lock` holds its number, a lock of a dead process is removed. Everybody else reads the last complete state (WAL) and says so on stderr. Only when there is no state yet do they wait.
- Cost: full build about 23 s of CPU, a question 0.15 to 0.35 s, a picture about 1 s.

## Files

| File | Job |
| --- | --- |
| `cli.mjs` | commands, options, help |
| `db.mjs` | freshness, lock, transactions |
| `schema.mjs` | tables |
| `geo.mjs` | degrees ↔ metres, headings, rectangles, folding of letters |
| [`index/`](index/README.md) | files → tables |
| [`ask/`](ask/README.md) | tables → answers |
| [`draw/`](draw/README.md) | picture from above |

Debugging: `ATLAS_TRACE=1` prints the stack of an error. The database can be deleted at any time.
Known limits: building ages are not in the map data; wishes of the plan are matched with landmarks by name; a content pack is read again when its own folder changes, not when the kit it imports changes.
