# Dünya dosyaları

Harita bir kez derlenir (`tools/geo`), oyun hazır dosyaları okur. Tüm ikili dosyalar aynı kabı kullanır: **OWC**.
Yazan: `tools/geo/owi_geo/columns.py` · Okuyan: `src/core/columns/columns.ts` · Karo çözücü: `src/kit/world/decode-tile.ts`

```mermaid
flowchart LR
  OSM[(OSM + DEM)] --> GEO[tools/geo]
  GEO --> IDX[index.json]
  GEO --> TILE[tiles/tx_tz.owt<br/>512 m karo]
  GEO --> FAR[far.owc<br/>bütün şehir, kaba]
  GEO --> ROADS[roads.owc<br/>yol ağı]
  GEO --> RAILS[rails.owc<br/>raylı hatlar]
  GEO --> FERRY[ferries.json]
  TILE --> KIT["@kit/world<br/>openTile()"]
  KIT --> LAYERS[katmanlar: arazi, yol, bina, ağaç...]
  FAR --> WORLD[world modülü]
  ROADS --> GRAPH[roads modülü]
  RAILS --> RAIL[rails modülü]
```

Yer: `public/worlds/<dünya>/`. Dünya tanımı: `worlds/<dünya>/world.json`. Zemin sınıfları: `worlds/ground.json`.

## Eksenler

x = doğu, y = yukarı, z = **güney**, metre. Deniz seviyesi y = 0. Karo (tx, tz): `x ∈ [tx·512, tx·512+512)`, `z ∈ [tz·512, tz·512+512)`.
`yaw` = three.js `rotation.y`: 0 kuzeye bakar, artı yön sola döner.

## OWC kabı

```
gzip( "OWC1" | u32 başlık uzunluğu | başlık JSON | 4'e tamamlama | sütun verileri, her biri 4'e tamamlanır )
başlık = { meta: {...}, columns: [ { name, type, count, at, codec?, stride?, planes?, scale?, offset? } ] }
```

- `type`: u8 i8 u16 i16 u32 i32 f32, küçük uçlu.
- `codec: "delta"`: değer, `stride` önceki değerden farktır. `codec: "grid"`: `sol + üst − solüst` tahmininden farktır, satır = `stride`.
- `planes: 1`: baytlar düzlem düzlem yazılır (önce tüm düşük baytlar).
- Gerçek değer = saklanan × `scale` + `offset`.
- **Yeni sütun eklemek hiçbir okuyucuyu bozmaz.** Sütun silme, anlam değiştirme veya tablo sırası değiştirme sürüm artırır (`meta.v`).

## Karo: `tiles/<tx>_<tz>.owt`

`meta = { v: 1, tx, tz, names: string[], decks: [{ kind, osm, ground, thickness }] }`

Plan konumları (`*.xz`) **karo merkezine göre** i16, 1/64 m adım, `delta` 2. Böylece karodan ±256 m taşabilirler. Çözücü köşe başlangıçlı metreye çevirir.
Halkalar kapatılmaz (son nokta = ilk nokta yazılmaz). Dış halka, kuzey yukarı haritada saat yönünün tersine; delikler saat yönünde.

| Sütun | Tip | Adet | İçerik |
| --- | --- | --- | --- |
| `height` | i16 ×0.02, grid 131 | 131² | 4 m ızgara, her yanda 1 fazla sıra. Yol, meydan ve rıhtım düzeltmesi **dahil**; köprü altında zemin |
| `ground` | u8 | 512² | 1 m hücre, `worlds/ground.json` satır numarası, kuzeybatıdan satır satır |
| `b.rings` / `b.ringSize` | u8 / u16 | bina / halka | halka sayısı / köşe sayısı |
| `b.xz` | plan | 2·köşe | |
| `b.osm` | u32, delta 1 | bina | bit 31 = relation. **Binalar bu değere göre sıralıdır**, parçalar art arda |
| `b.yBase` `b.yDoor` | i16 ×0.02 | bina | ayak izindeki en alçak zemin / kapıdaki zemin |
| `b.height` | u16 ×0.1 | bina | haritadaki duvar üstü yüksekliği (`yDoor`'dan), 0 = bilinmiyor |
| `b.estimate` | u16 ×0.1 | bina | yüzey modeli + komşulardan tahmin, hep dolu |
| `b.minHeight` `b.roofHeight` | u16 ×0.1 | bina | |
| `b.levels` `b.kind` `b.roof` | u8 | bina | kat, `BUILDING_KINDS`, `ROOF_SHAPES` |
| `b.wallColor` `b.roofColor` | u32 | bina | `0x1RRGGBB` ya da 0 |
| `b.mahalle` | u16 | bina | `index.json` → `mahalleler` |
| `b.edges` | u8 | köşe | `EDGE` bayrakları: cadde 1, bitişik 2, kapı 4, çarşı 8 |
| `b.name` | i32 | bina | `names` sırası ya da −1 |
| `s.rings` `s.ringSize` `s.xz` `s.ground` | u8 u16 plan u8 | yüzey | keskin kenarlı zemin alanları; **çakışmazlar**, karoya kırpılmıştır |
| `m.size` `m.xz` `m.kind` `m.width` | u16 plan u8 u16 ×0.05 | çizgi | yol boyaları, `MARK_KINDS` |
| `deck.verts` `deck.tris` `deck.parapets` `deck.piers` | u32 | tabliye | adetler |
| `deck.xz` `deck.y` | plan, i16 ×0.02 | köşe | köprü/üst geçit/alt geçit kapağı üst yüzeyi |
| `deck.index` `deck.parapet` | u32 | 3·üçgen, 2·kenar | tabliye içi köşe numarası; korkuluk kenarında dışarısı sağda |
| `deck.pierXz` `deck.pierY` `deck.pierYaw` `deck.pierWidth` | plan i16 ×0.02 f32 u16 ×0.05 | ayak | üst kot, yön, enine genişlik |
| `r.size` `r.xz` `r.y` `r.kind` `r.flags` | u16 plan i16 ×0.02 u8 u8 | ray | `RAIL_KINDS`; 1 köprü, 2 tünel |
| `t.xz` `t.kind` `t.height` | plan u8 u8 ×0.1 | ağaç | yalnız haritada olanlar ve cadde ağaçları; orman ve park ağaçları oyunda sınıf haritasından saçılır |
| `f.size` `f.xz` `f.kind` `f.height` | u16 plan u8 u16 ×0.05 | çit/duvar | `BARRIER_KINDS` |
| `p.rings` `p.ringSize` `p.xz` `p.level` | u8 u16 plan i16 ×0.02 | gölet | deniz seviyesinden yüksek sular |
| `poi.xz` `poi.type` `poi.yaw` `poi.name` `poi.building` | plan u16 f32 i32 i32 | mekân | `poiTypes` sırası; binadaki mekân cepheye oturtulmuş, `yaw` dışarı bakar |

Arazi hücresinin köşegeni çizimde, `sampleHeight` içinde ve çarpışma yüzeyinde **aynı** olmalıdır; bkz. `src/kit/world/README.md`.

## Uzak şehir: `far.owc`

`meta = { v, x, z, heights: {cell: 32, width, height}, ground: {cell: 8, ...}, mahalle: {cell: 64, ...}, tiles: ["tx_tz", ...] }` (x, z = dünyanın kuzeybatı köşesi)

| Sütun | Tip | İçerik |
| --- | --- | --- |
| `h` | i16 ×0.05, grid width | yükseklik düğümleri, deniz altı eksi |
| `g` / `m` | u8 / u16 | zemin sınıfı / mahalle numarası |
| `b.count` | u32 / karo | karodaki kutu sayısı; kutular karo dosyasındaki binalarla **aynı sırada** |
| `b.xz` | i16 1/64, delta 2 | kutu merkezi, karo merkezine göre |
| `b.yaw` | u8 ×π/256 | |
| `b.width` `b.depth` | u16 ×0.1 | |
| `b.y` `b.height` | i16 ×0.1, u16 ×0.1 | `yBase`; yüksekliği `height` ya da `estimate`, tabandan |
| `b.kind` `b.mahalle` `b.osm` | u8 u16 u32 delta 1 | |

## Yol ağı: `roads.owc`

`meta = { v, names: string[] }`. Kavşak ve çıkmaz uçları düğüm, aradaki parçalar kenardır. Dünya metresi.

| Sütun | Tip | İçerik |
| --- | --- | --- |
| `n.xz` | i32 ×0.01, delta 2 | düğüm |
| `n.flags` | u8 | 1 trafik ışığı, 2 dünyanın kenarı |
| `e.from` `e.to` | u32 delta 1 | düğüm numaraları |
| `e.class` | u8 | `ROAD_CLASSES` |
| `e.lanesF` `e.lanesB` `e.speed` | u8 | şerit, km/sa |
| `e.width` | u16 ×0.05 | taşıt yolu genişliği |
| `e.flags` | u8 | 1 köprü, 2 tünel, 4 göbek, 8 bağlantı kolu, 16 araba girer, 32 yaya girer, 64 bina içi |
| `e.name` `e.osm` | u32 | |
| `e.size` | u16 | nokta sayısı (uçlar dahil) |
| `pt.xz` / `pt.y` | i32 ×0.01 delta 2 / i16 ×0.02 | sürülen yüzeyin orta çizgisi |

## Raylı hatlar: `rails.owc`

`meta = { v, lines: [{ id, name, kind, color, loop, stations: [{ name, s }] }] }`; `l.size` u32, `pt.xz` i32 ×0.01 delta 2, `pt.y` i16 ×0.02, `pt.flags` u8 (1 köprü, 2 tünel). Hatlar `src/content/rail/*.json` dosyalarından seçilir.

## `index.json`, `ferries.json`

`index.json` = `WorldIndex` (`src/contracts/tile.ts`). `ferries.json` = `[{ name, points: [[x, z], ...] }]`.
