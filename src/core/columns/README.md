# core/columns — OWC okuyucu

Projedeki tek ikili biçim: adlı, tipli, sıkıştırılmış sütunlar + JSON üst bilgi. Ayrıntı: [`docs/world-format.md`](../../../docs/world-format.md)

```mermaid
flowchart LR
  P[Python: tools/geo/owi_geo/columns.py] -->|yazar| F[(.owt / .owc)]
  F --> G[gunzip] --> R[readColumns] --> C["get('b.osm') · floats('height')"]
```

Sütunlar ilk istendiğinde çözülür. `fixture.owc` Python tarafında yazılmıştır; test iki dilin anlaştığını kanıtlar.
Dosyanın hiçbir bağımlılığı yoktur; oyun, işçiler ve Node araçları aynı kodu yükler.
