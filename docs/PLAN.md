# Yol haritası

İstek: GTA tadında, gerçeğe yakın, uçsuz bucaksız bir İstanbul. Hikâye sona bırakıldı; motoru (görev sistemi, paralel evren alanı) baştan hazır.

```mermaid
flowchart TB
  T[0 Temel<br/>sözleşme, çekirdek, modelleme dili ✔] --> H[1 Harita<br/>arazi, yol, bina karoları]
  T --> K[1 Yapı takımları<br/>cami, köprü, yalı, gökdelen...]
  T --> A[2 Araçlar]
  H --> M[1 Motor<br/>dünya akışı, bina, su, gökyüzü]
  M --> O[2 Oynanış<br/>oyuncu, araç, trafik, insanlar, polis]
  M --> Y[2 Yaşam<br/>dükkân, yemek, ev, radyo, hile]
  K --> S[3 Semtler<br/>~105 parça, parça başına bir ajan]
  H --> S
  O & Y & A & S --> Q[4 Birleştirme<br/>oynanış testi, hız, hata, yayın]
  Q --> N[5 Sonrası<br/>hikâye, yeni şehirler, satış sürümü]
```

## Modüller

| Katman | Modüller |
| --- | --- |
| engine | `jobs` `render` `environment` `lights` `water` `models` `world` `terrain` `streets` `roads` `buildings` `shopfronts` `landmarks` `vegetation` `street-props` `rails` `tunnels` `physics` `input` `camera` `audio` `vfx` `characters` |
| gameplay | `entities` `player` `vehicles` `cars` `boats` `aircraft` `trains` `ferries` `traffic` `parking` `npcs` `animals` `wanted` `combat` `economy` `inventory` `interaction` `seating` `shops` `interiors` `litter` `cheats` `missions` `activities` `collectibles` `radio` `ambience` `save` |
| ui | `ui` `hud` `map` `menus` `notifications` `phone` `touch` `loading` `debug` `photo-mode` |

## İçerik

| Tür | Klasör | Hedef |
| --- | --- | --- |
| Semtler | `content/districts/<id>` | ~105 parça, liste: `worlds/istanbul/pieces.json` |
| Araçlar | `content/vehicles/<id>` | ~70: şehir arabaları, klasik, süper, yarış, dolmuş, otobüs, tekne, vapur, uçak, tren |
| İnsanlar | `content/characters/<id>` | ~40 tip |
| Dükkân, eşya, iç mekân | `content/{shops,items,interiors}/<id>` | ~30 dükkân tipi, ev, oteller, istasyonlar |
| Radyo | `content/radio/<id>` | ~10 istasyon, üretken özgün müzik |
| Hileler | `content/cheats/<paket>` | para, can, yemek, araç, tekne, uçak, hava, polis... |
| Görevler | `content/missions/<id>` | geçilebilir eğitim, taksi, kurye, yarış; hikâye sonra |
| Raylı hatlar | `content/rail/<id>.json` | tramvay, metro, Marmaray, füniküler |

## Yapı takımları (`src/kit/<ad>`)

`ottoman` cami, türbe, medrese, çeşme, hamam · `palace` saray, köşk, neoklasik cephe · `fortress` sur, kule, burç · `bridges` asma, kablo askılı, ayaklar ·
`towers` cam gökdelen, plaza · `waterfront` iskele, rıhtım, vapur iskelesi · `houses` ahşap ev, yalı, renkli sıra ev, cumba · `church` kilise, sinagog ·
`stadium` · `station` gar, metro girişi, durak · `props` sokak eşyası · `vehicle` araba gövdesi, tekerlek, iç mekân · `boat` · `aircraft` · `rail` · `person` insan iskeleti ve giysi

## Kararlar

| Konu | Karar | Neden |
| --- | --- | --- |
| Ölçek | 1:1, tek metrik eksen | gerçek harita doğrudan oturur; semtler kendiliğinden birleşir |
| Bölme | 512 m karolar (teknik) + semt klasörleri (insan) | karo akış içindir, semt ekleme/çıkarma içindir; biri diğerini bozmaz |
| Uzak görünüm | bütün şehrin kaba hâli hep bellekte | uçakta ve tepede ufuk hiç boş kalmaz |
| Sunucu | yok, durağan dosya | GitHub Pages'te çalışır; satış sürümünde lisans kontrolü sunucu ister |
| Veri tabanı | Atlas: manifest + karolardan üretilen SQLite | kaynak dosyalar gerçek, veritabanı türetilmiş; asla çelişmez |
