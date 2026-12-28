# owi_geo — shared Python library of the map compiler

```mermaid
flowchart LR
  W[(worlds/istanbul/world.json)] --> config[config.py<br/>projection, tile range, cache]
  config --> steps[steps of the pipeline]
  columns[columns.py<br/>OWC writer and reader] --> steps
  roads[roads.py<br/>road class, lanes, widths] --> steps
```

`to_local(lon, lat)` → (x east, z south) in metres. `save/load(name)` are only for cache files written by this pipeline.
`roads.py` is the only source for road facts, so that terrain, surfaces and graph can never disagree about a width or a lane.

## A part and the world it continues

| File | Job |
| --- | --- |
| `config.py` | `frame` and `bounds`, `partOf`; `owned()` = the tiles a world makes, `in_base()` = the ones its base has |
| `seam.py` | for `terrain.py`: one bare earth, heights of roads and rails known inside the base, the finished ground without a step behind the border; for `pack.py`: height nodes and quay nodes of the border tiles, bit by bit |
| `parts.py` | lists of names that go on, a road graph cut at the last tile, two graphs tied together by OSM way and place |
| `farland.py` | ground classes of land that gets no tiles |
| `pack_far.py` `pack_rails.py` | `join_far`, `join_profiles`, `open_lines`: two far cities, tracks over the border, finished lines |

Test: `python -m unittest owi_geo.parts_test`.

## Edge of the sea (`shore.py`, part of `pack.py`)

```mermaid
flowchart LR
  C[coastline] --> K[pieces of 4 m<br/>quay, sand, rock, bank]
  R[1 m classes of surfaces.py] --> K
  K -->|quay| H[hold the level of the land<br/>under every cell it touches] --> M[two rows of nodes move onto the line<br/>top and foot of the wall]
  K -->|sand, rock, bank| N[slope that crosses zero on the line]
  K -->|quay thinner than 6 m| D[deck]
  M & H & N & D --> T[tiles: height, e.*, v.*, q.*, deck.*]
  N --> F[far city: bed without held nodes]
```

A coast is a quay unless the map shows sand, rock or water behind it, or green land with hardly anything built within 50 m. `heights.npy` stays
as `terrain.py` wrote it. In inner corners of a harbour one end of every ground edge that would cross the water moves into the corner; or onto
the other end; the log of `pack.py` counts the few that find no place and stay as small wedges. Test: `python -m owi_geo.shore_test`.

## Terrain step (`terrain.py`)

```mermaid
flowchart LR
  T[(dem_*.tif<br/>surface model, 30 m)] --> dem[dem.py<br/>roofs, trees, bridges off<br/>4 m grid]
  C[(coast, areas)] --> dem_water[dem_water.py<br/>sea and sea bed] & dem_land[dem_land.py<br/>lakes, level places]
  dem --> dem_land --> H0[ground without roads]
  dem_water --> H0
  R[(roads, rails)] --> net[profile_net.py<br/>edges, points] --> cross[profile_cross.py<br/>what passes over what]
  H0 & cross --> solve[profile_solve.py<br/>all heights at once]
  solve --> carve[dem_carve.py<br/>roads into the ground]
  solve --> decks[decks.py<br/>ribbons, lids, terraces] --> share[decks_share.py] --> mesh[decks_mesh.py] --> place[decks_place.py<br/>heights, parapets, piers]
  carve --> place
  place --> O[(heights, graph, decks,<br/>rail_profiles, water)]
  O --> rep[dem_report.py<br/>numbers and pictures]
```

| File | Job |
| --- | --- |
| `dem.py` | `bare_earth`: low envelope and thin plate below the roofs; `to_benchmarks`: published heights where every sample is a roof |
| `dem_water.py`, `dem_land.py` | sea left/right of the coastline, depth by distance and basin; inland water, pitches and squares |
| `profile_net.py`, `profile_cross.py` | road and rail network with shared unknowns at nodes; clearances and levels tied side by side |
| `profile_solve.py` | sparse least squares: near the ground, little curvature; slope limit, clearance and tunnel depth are switched on where violated. `_LEVELS` holds the real heights of the big bridges |
| `dem_carve.py` | `carve` blends roads into the grid, `press` keeps higher ground out of a road |
| `decks*.py` | bridges, lids over underpasses, sea piers, and terraces (streets that lost their ground to a lower road beside them) |
| `profile_export.py` | `graph.pkl` and `rail_profiles.pkl` |

Order: streets and rails first, then footways on top of the finished streets. The whole world takes about 5 minutes of CPU time.

Looking for a fault: `terrain.py --window lat,lon,radius --out <folder>` runs one quarter in seconds, `--view` with the same
arguments draws it, and the report at the end names the worst places in world metres. At the rim of a window bridges end in the air.
Bridges that end on a lift or have a loose end in the map also show up as "off the ground"; that is what the map says.
