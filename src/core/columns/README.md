# core/columns — OWC reader

The only binary format of the project: named, typed, compressed columns + a JSON header. Details: [`docs/world-format.md`](../../../docs/world-format.md)

```mermaid
flowchart LR
  P[Python: tools/geo/owi_geo/columns.py] -->|writes| F[(.owt / .owc)]
  F --> G[gunzip] --> R[readColumns] --> C["get('b.osm') · floats('height')"]
```

Columns are decoded when first asked for. `fixture.owc` was written by the Python side; the test proves that both languages agree.
The file has no dependencies: the game, the workers and Node tools load the same code.
