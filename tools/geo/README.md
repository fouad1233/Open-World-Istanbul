# tools/geo — map compiler

Turns OpenStreetMap and elevation data into the files the game reads. Output format: [`docs/world-format.md`](../../docs/world-format.md)

```mermaid
flowchart LR
  S0[0 fetch.py<br/>download, cut to the border] --> S1[1 extract.py<br/>OSM → records]
  S1 --> S2[2 terrain.py<br/>bare earth + road profiles + decks]
  S1 --> S3[3 surfaces.py<br/>roads, sidewalks, squares, paint]
  S1 --> S4[4 buildings.py<br/>heights, fronts, doors, places]
  S2 & S3 & S4 --> S5[5 pack.py<br/>tiles, far city, road graph]
  S5 --> O[(public/worlds/istanbul)]
  C[(.cache/istanbul/*.pkl)] --- S1 & S2 & S3 & S4 & S5
```

```bash
python3 -m venv tools/geo/.venv && tools/geo/.venv/bin/pip install -r tools/geo/requirements.txt
sudo apt install osmium-tool        # macOS: brew install osmium-tool
tools/geo/.venv/bin/python tools/geo/fetch.py
tools/geo/.venv/bin/python tools/geo/extract.py     # ~75 s: 466 K buildings, 139 K roads, 79 K places
```

A new city: add `worlds/<id>/world.json` and change `WORLD_ID` in `owi_geo/config.py`.

## Files between the steps (`.cache/istanbul/`)

The steps talk only through these files; rewriting one step changes no other. Positions are world metres (x east, z south).

| File | Written by | Content |
| --- | --- | --- |
| `buildings roads rails areas coast pois trees tree_rows barriers admin routes crossings signals` `.pkl` | extract | fields: see `extract.py` |
| `heights.npy` | terrain | float32 `[NZ, NX]`, the whole world, 4 m nodes. Node `[j, i]` is at `x = X0 + (i − 1)·4`, `z = Z0 + (j − 1)·4`; one extra row on each of the four sides. Corrections for roads, squares and quays included, sea bed negative |
| `graph.pkl` | terrain | `nodes` (n,2) x,z · `node_flags` · `edges`: arrays from, to, cls (index), lanes_f, lanes_b, width, speed, flags, name, osm · `pts`: (k,3) x,y,z per edge |
| `decks.pkl` | terrain | list of decks: `tile` (tx,tz), kind, osm, ground, thickness, positions (n,3), indices (m,3), parapets (k,2), piers (p,5: x,z,y,yaw,width). **Cut at the tile borders** |
| `rail_profiles.pkl` | terrain | track way id → (n,3) x,y,z |
| `surfaces/<tx>_<tz>.pkl` | surfaces | `surfaces` [(ground index, polygon)], `marks` [(kind index, width, (n,2))], `ground` uint8 [512,512], `ponds` [polygon], `trees` [(x, z, kind, height)], `barriers` [(kind, height, (n,2))] |
| `buildings/<tx>_<tz>.pkl` | buildings | building records sorted by OSM id: edge flags, estimated height, neighbourhood, colours, places moved onto the fronts |
| `neighbourhoods.pkl` | buildings | list of `{municipality, name}`; entry 0 = open water |

Road class, lanes and widths always come from `owi_geo/roads.py`; the order of ground classes from `worlds/ground.json`.
