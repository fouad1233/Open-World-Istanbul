# Ortak kurallar

Tarayıcıda çalışan, gerçek haritayla 1:1 ölçekte kurulan açık dünya İstanbul oyunu. TypeScript, three.js WebGPU (TSL), Rapier.
Aynı ağaçta aynı anda çok kişi/ajan çalışır. Bu dosya herkes için geçerlidir; önce bunu, sonra yalnız işinle ilgili README'yi oku.

## 1. Nerede ne var

```mermaid
flowchart LR
  Q[Soru] --> A["npm run -s atlas -- help<br/>semt, bina, yol, mekân, modül, servis, olay"]
  Q --> C[src/contracts<br/>tek ortak dil]
  Q --> R[klasörün README'si<br/>blok diyagram]
  Q --> D[docs/world-format.md<br/>harita dosyaları]
  Q --> P[docs/PLAN.md<br/>kim neyi yapıyor]
```

Depoyu baştan sona okuma. Atlas ya da `grep` ile bul, ilgili 1–3 dosyayı oku, işe başla.

## 2. Sınırlar

- **Yalnız sana verilen klasörlere yaz.** Başka yerde hata görürsen raporunda söyle; işini durduran tek satırlık bariz hatayı düzeltebilirsin.
- `contracts` dosyalarında var olan alanı değiştirme. Yeni servis/olay/iş: `src/contracts/ext/<modül>.ts` (bkz. oradaki README).
- Modül ve içerik klasörleri birbirini import etmez; yalnız `@contracts`, `@core`, `@kit`. Haberleşme: `ctx.services` ve `ctx.events`.
- İçerik paketleri klasör taramasıyla bulunur (`import.meta.glob`); hiçbir yerde elle liste tutma.
- Servisi olmayan modül oyunu düşürmemeli: şart olan `requires`, olsa iyi olan `optional` + `tryGet`.
- Yeni npm paketi ekleme.

## 3. Biçim

- Metre, saniye, radyan, kg. x doğu, y yukarı, z güney; deniz y = 0. Model önü −Z. `yaw` = `rotation.y` (0 kuzey, + sola); veri dosyalarında `headingDeg` (0 kuzey, saat yönü).
- Kod ve kod yorumları İngilizce; README Türkçe; oyuncunun gördüğü her metin `{ tr, en }`.
- `erasableSyntaxOnly`: `enum`, `namespace`, parametre özelliği yok. Göreli importta uzantı yazılır (`./x.ts`). three: `three/webgpu`, `three/tsl`.
- Durumu olan şey sınıf, durumu olmayan şey fonksiyon. Dosya ~300 satır, en çok 700. Ölü kod, kullanılmayan seçenek, "ileride lazım olur" yok.
- Yorum yalnız koddan anlaşılmayanı anlatır (birim, neden, tuzak).
- Dünya içeriğinde `Math.random()` yok: `ctx.rng('ad')`, `b.random()`, `hash2(x, z)`.

## 4. Modül

```
src/modules/<engine|gameplay|ui>/<id>/
  manifest.json   id, layer, title{tr,en}, summary, provides, requires, optional, emits, listens, order
  index.ts        export default { init, start, update, dispose, ... } satisfies GameModule   (kısa: kurar ve bağlar)
  *.ts            tek işi olan sınıflar
  jobs/*.ts       işçide çalışan ağır hesap (defineJob)
  *.test.ts       saf mantığın testi
  README.md       ne yapar + mermaid blok diyagram + dosya tablosu + hata ayıklama notu
```

- Servisi `init` içinde kaydet; dünyayı `start` içinde kullan. `dispose` aldığın her şeyi bırakır.
- Karoya bağlı her şey `world.addLayer(...)` ile gelir ve `onDispose` ile gider.
- 2 ms'yi geçen hesap işçiye (`jobs.run`), sahneye ekleme `jobs.main` ile kare bütçesine.
- Canlı değer ve düğmeleri `ctx.debug` ile F3 paneline koy.
- Her klasörde, içi kod olan alt klasörler dahil, README + mermaid bulunur.

## 5. Model

`ModelBuilder` ile kodla yazılır: [`src/kit/model/README.md`](src/kit/model/README.md). Hazır parçalar: `src/kit/*/README.md`.
Gerçeğine benzemesi için önce kaynak topla (ölçü, plan, fotoğraf: `tools/ref/ref.py "Ortaköy Mosque"`), sonra yaz, sonra **resmine bakıp** düzelt. Fotoğrafla yan yana düşün: oran, silüet, renk, ritim.

## 6. Çalışma döngüsü

```bash
npm run -s typecheck -- <klasörün>        # yalnız kendi hataların
npx vitest run <klasörün>
npm run -s shot -- model <dosya.ts> --views on-sag,arka-sol,goz-on     # PNG'yi aç ve bak
npm run -s shot -- game --at <enlem,boylam> --heading <derece> --height 2
npm run -s check -- <klasörün>            # mimari kurallar
```

Yaz → bak → düzelt; ilk denemede güzel olmaz. Her anlamlı adımda **küçük commit**, yalnız kendi yolların. `git add -A`, `stash`, `reset`, `checkout` ile başkasının işine dokunma.

Makine paylaşımlı (4 çekirdek): 60 saniyeyi geçen komutu böl, arka planda süreç bırakma, işi biten tarayıcıyı kapat.

## 7. Bütçe (yüksek ayar, sokak seviyesi, 60 kare)

| | Toplam | Tek parça |
| --- | --- | --- |
| Çizim çağrısı | ≤ 1200 | araç ≤ 6, simge yapı ≤ 12, karo katmanı ≤ 12 |
| Üçgen | ≤ 4 M | araç 12–25 B, simge yapı LOD0 30–120 B / LOD1 ≤ 15 B / LOD2 ≤ 1,5 B |
| Ana iş parçacığı | ≤ 8 ms | modül ≤ 0,5 ms |
| Işık | ≤ 32 gerçek ışık | `lights` servisi seçer |

Aynı şeyden çok varsa örneklenir (instancing). Her kare yeni dizi/nesne yaratma.

## 8. Lisans ve gizlilik

- Oyun ileride satılabilir: yalnız CC0, kendi üretimimiz ve OSM/Copernicus verisi girer. Kaynak: [`docs/LICENSES.md`](docs/LICENSES.md).
- İnternetteki fotoğraf **yalnız bakmak** içindir; dosyası, kırpıntısı, dokusu depoya girmez. Google Maps/Street View görüntüsünden ölçü veya model çıkarma; Wikimedia Commons, belediye, mimarlık ve ansiklopedi kaynaklarını kullan.
- Marka, logo, slogan yok: GTA gibi uydurma adlar. Gerçek yer ve anıt adları serbest. Gerçek özel kişiler oyuna girmez.
- Ortam değişkenlerini yazdırma, kullanma, dosyaya koyma. Dış hizmete proje veya kullanıcı bilgisi gönderme.

## 9. Bitti demek

Çalışıyor, resmine bakıldı, tip hatası ve `check` hatası sıfır, saf mantık testli, README + diyagram var, commit atıldı.
Rapor kısa: ne yapıldı, neyi kanıtladın, bilinen eksik, başkasını ilgilendiren bulgu. Denemediğin şeyi denenmiş gibi yazma.
