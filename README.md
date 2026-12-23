# Open World İstanbul

Tarayıcıda çalışan, **gerçek harita verisiyle 1:1 ölçekte** kurulan açık dünya İstanbul oyunu.
three.js + WebGPU (WebGPU yoksa WebGL2), TypeScript, Rapier fizik.

> Yapım aşamasında. Hikâye bilerek sona bırakıldı; motoru hazır, içeriği sonra eklenecek.

## Çalıştırma

```bash
npm install
npm run dev        # http://localhost:5173
```

| Komut | İş |
| --- | --- |
| `npm run build` | Yayın paketi (`dist/`) |
| `npm test` | Birim testleri |
| `npm run typecheck` | Tip denetimi |
| `npm run shot -- model <dosya>` | Bir modelin ekran görüntüsü |

## Büyük resim

```mermaid
flowchart TB
  OSM[(OpenStreetMap + yükseklik verisi)] -->|tools/geo| TILES[(public/worlds/istanbul<br/>512 m karolar)]
  TILES --> ENGINE
  subgraph GAME[src]
    CONTRACTS[contracts<br/>tipler: tek ortak dil]
    CORE[core<br/>çekirdek, matematik]
    KIT[kit<br/>modelleme dili, malzemeler]
    ENGINE[modules/engine]
    PLAY[modules/gameplay]
    UI[modules/ui]
    CONTENT[content<br/>semtler, araçlar, insanlar, dükkânlar]
  end
  CORE --> ENGINE & PLAY & UI
  KIT --> CONTENT
  CONTENT --> ENGINE & PLAY
  CONTRACTS -.-> CORE & KIT & ENGINE & PLAY & UI & CONTENT
```

- **Tak-çıkar:** Klasörü ekle, özellik gelir; klasörü sil, özellik gider. Modüller birbirini import etmez.
- **Hata yalıtımı:** Bozulan modül raporlanır ve kapanır, oyun sürer.

## Veri ve lisans

Harita verisi © OpenStreetMap katkıcıları (ODbL). Yükseklik: Copernicus DEM GLO-30.
