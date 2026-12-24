# data — berths and courses

```mermaid
flowchart LR
  T[(map tiles, 1 m raster)] --> B[berth: free water beside a quay]
  F[(far.owc, 8 m raster)] --> C[course: cheapest way away from shores, moored ships and the lanes of the big ships]
  B --> C --> R[(routes.json)]
```

`python src/modules/gameplay/ferries/data/make_routes.py` (numpy, scipy; two minutes) after a change of the map or of the tables at its top: `SHIPS`, `PIERS`, `LINES`, `STRAIT`.
A pier that a line calls at twice in a round has two berths, one per direction.
