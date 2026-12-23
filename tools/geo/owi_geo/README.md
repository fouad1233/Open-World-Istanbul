# owi_geo — ortak Python kütüphanesi

```mermaid
flowchart LR
  W[(worlds/istanbul/world.json)] --> config[config.py<br/>izdüşüm, karo sınırları, önbellek]
  config --> adim[boru hattı adımları]
  columns[columns.py<br/>OWC yazıcı/okuyucu] --> adim
```

`to_local(lon, lat)` → (x doğu, z güney) metre. `save/load(ad)` yalnız bu boru hattının yazdığı önbellek dosyaları içindir.
