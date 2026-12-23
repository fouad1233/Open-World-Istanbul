# tools/geo — harita derleyici

OpenStreetMap ve yükseklik verisini oyunun okuduğu dosyalara çevirir. Çıktı biçimi: [`docs/world-format.md`](../../docs/world-format.md)

```mermaid
flowchart LR
  S0[0 fetch.py<br/>indir, sınırla kırp] --> S1[1 extract.py<br/>OSM → kayıtlar]
  S1 --> S2[2 terrain.py<br/>çıplak arazi + yol eğimleri]
  S1 --> S3[3 surfaces.py<br/>yol, kaldırım, meydan alanları]
  S2 & S3 --> S4[4 pack.py<br/>karolar, uzak şehir, yol ağı]
  S4 --> O[(public/worlds/istanbul)]
  C[(.cache/istanbul/*.pkl)] --- S1 & S2 & S3 & S4
```

```bash
python3 -m venv tools/geo/.venv && tools/geo/.venv/bin/pip install -r tools/geo/requirements.txt
sudo apt install osmium-tool        # macOS: brew install osmium-tool
tools/geo/.venv/bin/python tools/geo/fetch.py
tools/geo/.venv/bin/python tools/geo/extract.py     # ~75 sn: 466 B bina, 139 B yol, 79 B mekân
```

Yeni şehir: `worlds/<id>/world.json` ekle, `owi_geo/config.py` içindeki `WORLD_ID` değerini değiştir.
