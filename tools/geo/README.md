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
  S5 --> O[(public/worlds/istanbul)]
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
$PY pack.py --lines                                              # only roads, rails and ferries
$PY validate.py --picture 41.0068,28.9775,420 /tmp/view.png      # top view: does everything line up?
```

A new city, or a small test world inside the same frame: add `worlds/<id>/world.json` and set the environment variable `OWI_WORLD=<id>` for every step (default `istanbul`).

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
| `surfaces/<tx>_<tz>.pkl` | surfaces | `surfaces` [(ground index, polygon)], `marks` [(kind index, width, (n,2))], `ground` uint8 [512,512], `ponds` [polygon], `trees` [(x, z, kind, height)], `barriers` [(kind, height, (n,2))] |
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
| `owi_geo/pack_boxes.py` `pack_far.py` | rectangles and coarse grids of the far city |
| `owi_geo/pack_roads.py` `pack_rails.py` | road graph; rail lines from OSM relations, cable car ropes, ferries |
| `owi_geo/pack_check.py` `pack_view.py` | checks and top view for `validate.py` |

What keeps the city small: the raster stores only the land between polygons (−10 KB per tile), a height node may move by 2 cm to match the prediction (−2 KB), kerbs lose points that are within 4 cm of the line (−1 KB), and the compressor starts a new code table where the kind of data changes (−7 %).
A building that stands on water takes the level of its pier, of the quay behind it, or 1.2 m.
