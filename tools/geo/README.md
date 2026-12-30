# tools/geo — map compiler

Turns OpenStreetMap and elevation data into the files the game reads. Output format: [`docs/world-format.md`](../../docs/world-format.md)

```mermaid
flowchart LR
  S0[0 fetch.py<br/>download, cut to the border] --> S1[1 extract.py<br/>OSM → records]
  S1 --> S2[2 terrain.py<br/>bare earth + road profiles + decks]
  S1 --> S3[3 surfaces.py<br/>roads, sidewalks, squares, paint]
  S1 --> S4[4 buildings.py<br/>heights, fronts, doors, places]
  S2 & S3 & S4 --> S5[5 pack.py<br/>tiles, far city, road graph, rail and ferry lines]
  R[src/content/rail/*.json] --> S5
  S5 -- one piece --> O[(public/worlds/istanbul)]
  S5 -- a part --> S6[6 join.py<br/>puts it into the finished map] --> O
  O --> V[validate.py<br/>checks, top view]
  C[(.cache/istanbul/*.pkl)] --- S1 & S2 & S3 & S4 & S5
```

```bash
python3 -m venv tools/geo/.venv && tools/geo/.venv/bin/pip install -r tools/geo/requirements.txt
sudo apt install osmium-tool        # macOS: brew install osmium-tool
cd tools/geo; PY=.venv/bin/python
$PY fetch.py          # download, depends on the line
$PY extract.py        #  ~2 min   466 K buildings, 139 K roads, 79 K places
$PY terrain.py        # ~17 min   heights, road and rail profiles, bridge decks
$PY surfaces.py       # ~45 min   roads, sidewalks, squares, paint; 2 processes
$PY buildings.py      #  ~7 min   heights, facades, doors, places
$PY pack.py           #  ~7 min   everything into public/worlds/istanbul; 2 processes
$PY validate.py       #  ~2 min   must end with "ok"
```

Times: a shared 4-core machine under load; alone it is about three times faster. Surfaces and buildings do not depend on each other.
All steps of the world run over the whole city. Shortcuts while you work on one of them:

```bash
$PY surfaces.py --window 41.0369,28.9851,400                     # only the tiles around a place
$PY pack.py --window 41.0369,28.9851,400 --out /tmp/w            # the same, into another folder
$PY pack.py --lines                                              # only roads, rails and ferries, into .cache/istanbul/packed
$PY validate.py --picture 41.0068,28.9775,420 /tmp/view.png      # top view: does everything line up?
```

A new city, or a small test world inside the same frame: add `worlds/<id>/world.json` and set the environment variable `OWI_WORLD=<id>` for every step (default `istanbul`).

## A map in parts

Istanbul was compiled up to 29.18° E first. The rest came later as a part of its own, so that not one byte of the 2,646 old tiles changed.

| World | `world.json` | What it makes |
| --- | --- | --- |
| `istanbul` | `bounds` = the whole map of the game, `frame` = what is compiled under this name, `parts` | 28.76–29.18° E, 40.84–41.13° N |
| `istanbul-east` | `partOf: "istanbul"`, `outline` = the land that gets tiles | Kartal to Gebze; north of 40.94° only along the motorway O-4 |
| `istanbul-north-east` | `partOf: "istanbul"`, empty `outline` | the woods of Ömerli, only for the far city |
| `istanbul-darica` | `partOf: "istanbul-east"` | the last quarters of Darıca, so that the map ends at the sea in the south and not in a street |

```mermaid
flowchart LR
  B[(finished map<br/>+ cache of the base)] -->|bare earth, heights of roads and rails| T["terrain.py (seam.py)"]
  B -->|heights of the border tiles, lists of names| P["pack.py (parts.py)"]
  T --> P --> K[(.cache/<part>/packed)] --> J[join.py]
  B --> J --> N[(finished map)]
```

```bash
export OWI_WORLD=istanbul-east       # needs .cache/istanbul: dem_bare.npy heights.npy graph.pkl rail_profiles.pkl rails.pkl routes.pkl pois.pkl world.osm.pbf
$PY fetch.py; $PY extract.py; $PY terrain.py; $PY surfaces.py; $PY buildings.py; $PY pack.py   # 1.6 + 3 + 1 + 2.5 min, the slow ones
$PY join.py                          # half a minute; doing it twice changes nothing
$PY join.py --rails m7               # after a change in src/content/rail/m7.json
OWI_WORLD=istanbul $PY validate.py
OWI_WORLD=istanbul-darica: the same steps, less than a minute · OWI_WORLD=istanbul-north-east: fetch.py, extract.py, terrain.py --bare, pack.py, join.py
export OWI_CACHES=<other tree>/tools/geo/.cache      # where to look for the caches of the other parts when this tree has none
OWI_WORLD=istanbul $PY pack.py       # a new version of the first frame goes to .cache/istanbul/packed: join.py --base puts it under the parts
```

### A few streets only

`worlds/istanbul/measured.json` holds what somebody measured on the spot, it beats OpenStreetMap: `widths` of roads by way id, `points` of streets that lie elsewhere (every line through such a point follows), `paving` for corners and mouths
that are no band of even width. `owi_geo/measured.py` gives it to the compiler, `openRoads` of `kit/world` reads widths and points for the lanes. After a change the map need not be made again:
a small world in the same frame gives its streets to the finished tiles, everything else in them stays.

```bash
export OWI_WORLD=istanbul-gtu        # its bounds reach a little beyond the tiles; the cache needs links to marmara.osm.pbf and the four dem_*.tif
$PY fetch.py; $PY extract.py; $PY terrain.py; $PY surfaces.py; $PY buildings.py      # half a minute
$PY graft.py --check 63_45 64_45     # which columns would change
$PY graft.py 63_45 64_45
node --experimental-strip-types --no-warnings gateways.ts      # the list of passages through houses belongs to one state of the tiles
```

How the two meet: the frame of a part reaches two columns of tiles over the border. Inside the base every height of the ground, of roads and of rails is known and
fixed, the new ones go on from there; a part takes over the shared height nodes of the border tiles bit by bit. Roads get a point exactly on the border, `join.py` ties
the two ends of one OSM way together and prints what it found (166 roads, heights at most 4 cm apart before they are tied). Nodes, edges and boxes of the base keep their
numbers; the parts among themselves come in the order in which they were joined last. Join them in the order of `parts`: on a row of far heights that two parts share the last one wins. A part goes on with the lists of neighbourhoods and place types of the finished map, so join one part before you pack the next.

## Files between the steps (`.cache/istanbul/`)

The steps talk only through these files; rewriting one step changes no other. Positions are world metres (x east, z south).

| File | Written by | Content |
| --- | --- | --- |
| `buildings roads rails areas coast pois trees tree_rows barriers admin routes crossings signals` `.pkl` | extract | fields: see `extract.py` |
| `heights.npy` | terrain | float32 `[NZ, NX]`, the whole world, 4 m nodes. Node `[j, i]` is at `x = X0 + (i − 1)·4`, `z = Z0 + (j − 1)·4`; one extra row on each of the four sides. Corrections for roads, squares and quays included, sea bed negative |
| `graph.pkl` | terrain | `nodes` (n,2) x,z · `node_flags` · `edges`: arrays from, to, cls (index), lanes_f, lanes_b, width, speed, flags, name, osm · `pts`: (k,3) x,y,z per edge |
| `decks.pkl` | terrain | list of decks: `tile` (tx,tz), kind, osm, ground, thickness, positions (n,3), indices (m,3), parapets (k,2), piers (p,5: x,z,y,yaw,width). **Cut at the tile borders** |
| `rail_profiles.pkl` | terrain | track way id → (n,3) x,y,z |
| `water.pkl` | terrain | inland water: list of dicts, one per lake, pond or stretch of river, with its polygon and level |
| `surfaces/<tx>_<tz>.pkl` | surfaces | `open` uint8 [512,512]: `ground` with rough land, only with `openLand` · `surfaces` [(ground index, polygon)], `marks` [(kind index, width, (n,2))], `ground` uint8 [512,512], `ponds` [polygon], `trees` [(x, z, kind, height)], `barriers` [(kind, height, (n,2))] |
| `buildings/<tx>_<tz>.pkl` | buildings | building records sorted by OSM id: edge flags, estimated height, neighbourhood, colours, places moved onto the fronts |
| `neighbourhoods.pkl` | buildings | list of `{municipality, name}`; entry 0 = open water |

Road class, lanes and widths always come from `owi_geo/roads.py`; the order of ground classes from `worlds/ground.json`.

## Step 5 in detail

| File | Job |
| --- | --- |
| `owi_geo/shore.py`, `owi_geo/steep.py` | part of `pack.py`: the exact edge of the sea, and grass where paving would be steeper than 20° |
| `pack.py` | command line, workers, `index.json` |
| `owi_geo/pack_tile.py` | columns of a tile; ground under walls and doors |
| `owi_geo/pack_raster.py` | class raster without what the polygons already say (same arithmetic as `src/kit/world/paint.ts`) |
| `owi_geo/pack_thin.py` | points of lines and kerbs that carry no shape, rounding noise of the heights |
| `owi_geo/pack_boxes.py` `pack_far.py` | rectangles and coarse grids of the far city, also of two maps joined |
| `owi_geo/farland.py` | ground classes of land without tiles |
| `owi_geo/surf_open.py` | part of `surfaces.py`, for worlds with `openLand` in world.json: ground the map does not describe is paved only near houses (12-17 m, factory halls 25-34 m) and in the pockets between them, the rest is grass, scrub and bare earth. `except` = OSM areas that keep their ground (the campus of Gebze). Coast, trees and heights go by the raster from before, so nothing else moves |
| `owi_geo/seam.py` `parts.py` | a part next to its base: known heights, border tiles, roads cut at the last tile and tied together |
| `owi_geo/pack_roads.py` `pack_rails.py` | road graph; rail lines from OSM relations, cable car ropes, ferries |
| `owi_geo/pack_check.py` `pack_view.py` | checks and top view for `validate.py` |

What keeps the city small: the raster stores only the land between polygons (−10 KB per tile), a height node may move by 2 cm to match the prediction (−2 KB), kerbs lose points that are within 4 cm of the line (−1 KB), and the compressor starts a new code table where the kind of data changes (−7 %).
A building longer than a tile can hold (the terminal of Sabiha Gökçen) is cut at the tile borders; the pieces keep its id and meet in a party wall.
A building that stands on water takes the level of its pier, of the quay behind it, or 1.2 m.

## Streets through houses

After `pack.py`: `node --experimental-strip-types --no-warnings tools/geo/gateways.ts` (40 s) writes `gateways.json`: which houses get an opening for a street, stand back from it or make way. See [`gateways/`](gateways/README.md).
