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

## Adımlar arası dosyalar (`.cache/istanbul/`)

Adımlar yalnız bu dosyalarla haberleşir; biri yeniden yazılınca diğerleri değişmez. Konumlar dünya metresidir (x doğu, z güney).

| Dosya | Yazan | İçerik |
| --- | --- | --- |
| `buildings roads rails areas coast pois trees tree_rows barriers admin routes crossings signals` `.pkl` | extract | alanları `extract.py` içinde |
| `heights.npy` | terrain | float32 `[NZ, NX]`, bütün dünya, 4 m düğümler. `[j, i]` düğümü `x = X0 + (i − 1)·4`, `z = Z0 + (j − 1)·4`; dört yanda birer fazla sıra. Yol, meydan ve rıhtım düzeltmesi dahil, deniz dibi eksi |
| `graph.pkl` | terrain | `nodes` (n,2) x,z · `node_flags` · `edges`: from, to, cls (sıra), lanes_f, lanes_b, width, speed, flags, name, osm dizileri · `pts`: kenar başına (k,3) x,y,z |
| `decks.pkl` | terrain | tabliye listesi: `tile` (tx,tz), kind, osm, ground, thickness, positions (n,3), indices (m,3), parapets (k,2), piers (p,5: x,z,y,yaw,width). **Karo sınırından kesilmiştir** |
| `rail_profiles.pkl` | terrain | ray yolu kimliği → (n,3) x,y,z |
| `surfaces/<tx>_<tz>.pkl` | surfaces | `surfaces` [(zemin sırası, çokgen)], `marks` [(tür sırası, genişlik, (n,2))], `ground` uint8 [512,512], `ponds` [çokgen], `trees` [(x,z,tür,yükseklik)], `barriers` [(tür, yükseklik, (n,2))] |
| `buildings/<tx>_<tz>.pkl` | buildings | OSM kimliğine göre sıralı bina kayıtları: kenar bayrakları, tahmini yükseklik, mahalle, renk, cepheye oturtulmuş mekânlar |

Yol sınıfı, şerit ve genişlik hep `owi_geo/roads.py`'den gelir; zemin sınıfı sırası `worlds/ground.json`'dan.
