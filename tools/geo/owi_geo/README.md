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
