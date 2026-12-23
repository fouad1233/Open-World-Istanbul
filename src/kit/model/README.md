# kit/model — modelleme dili

Bütün binalar, araçlar ve eşyalar `ModelBuilder` ile kodla çizilir. Çıktı saf veridir (`ModelData`); aynı kod oyunda,
işçide, testte ve görüntüleyicide çalışır.

```mermaid
flowchart LR
  A["build(b, { lod })"] --> B[ModelBuilder<br/>malzeme + dönüşüm durumu] --> C[MeshBuffer<br/>sınıf başına tek çizim] --> D[ModelData]
  D --> E[kit/render: sahne]
  D --> F[physics: çarpışma]
  D --> G[lights, anchors, signs]
```

## Çerçeve

- Metre, radyan. +X sağ, +Y yukarı, **−Z ön**. Model zeminde (y = 0) ve ortalanmış durur.
- Her ilkel, o anki çerçevede **y = 0 üstünde, x ve z'de ortalı** çizilir. Kaydırmak için `{ x, y, z, ry }` ya da `b.at(...)`.
- `ring` öğeleri önden başlar ve dışarı bakar. `wall` dış yüzü z = 0'da −Z'ye bakar, kalınlık içeri gider; `openings.x` duvarın **dışarıdan bakınca sol** ucundan ölçülür.
- `lathe` ve `sweep` profili alttan üste yazılınca yüzler dışa bakar. `sweep` profilinde x = gidiş yönünün sağı; üstten bakınca saat yönünün tersine dolanan yol dışarı verir.

## Özet

```ts
b.mat('limestone')                         // malzeme; b.mat('plaster', '#c98f5a') boyalı
b.box(w, h, d, { bevel: .02, skip: 'b' })  // skip: t b l r f k (k = arka)
b.cylinder(r, h, { top: r2, segments: 24 }).cone(r, h).sphere(r).dome(r, { rise: r * .8, ribs: 16 }).torus(R, r)
b.lathe([[1, 0], [.8, 2], [0, 3]])         // dönel gövde: minare, kubbe, vazo
b.extrude([[x, z], ...], h, { holes })     // plan üzerinden prizma
b.sweep([[0, 0], [.2, .1], [0, .3]], path, { closed: true })   // silme, korkuluk, bordür
b.tube(path, r).cable(a, b, sarkma, r)
b.loft([{ z: -2, outline }, { z: 0, outline }, ...])           // gövde: araba, tekne, uçak
b.wall(8, 3.2, .25, [{ x: 2, y: .9, w: 1.2, h: 1.6, shape: 'round' }], { glass: 'window', frame: 'white' })
b.arch(3, 5, 1, { shape: 'pointed', pier: .8, top: 1 }).stairs(3, .16, .3, 10).roof('hip', 10, 8, 3, { overhang: .5 })
b.at(0, 12, 0, b => b.dome(6))             // alt çerçeve; b.at({ ry: Math.PI / 2, s: 1.2 }, fn)
b.repeat(5, [3, 0, 0], (b, i) => ...).ring(8, 6, (b, i) => b.cylinder(.3, 4)).mirrorX((b, yan) => ...)
b.instances([{ x, z, ry }, ...], b => sütun(b))   // aynı parçadan çok varsa: tek geometri
b.node('kapi.sol', [-.7, .9, 0], b => ...) // hareketli parça
if (b.detail) { ... }                      // yalnız yakından görünen ayrıntı
b.sign('LEZZET DURAĞI', 3, .6, { y: 3, z: -.1, background: '#8c1f1f', color: '#fff', glow: 1 })
b.light([0, 5, 0], { color: '#ffd9a0', intensity: 150, range: 18, when: 'night' }).anchor('door.main', [0, 0, -4])
b.solid(b => ...)                          // içindeki üçgenler çarpışma yüzeyi; ucuz olan: b.collideBox(w, h, d)
```

## Ayrıntı düzeyleri

| lod | Uzaklık | Beklenti |
| --- | --- | --- |
| 0 | 0–150 m | `b.detail` açık; pencere derinliği, silme, korkuluk |
| 1 | 150–900 m | küçük parça yok, `segments` kendiliğinden azalır |
| 2 | ufuk | yalnız siluet, < 1500 üçgen |

Görmek için: `npm run -s shot -- model <dosya.ts> --views on-sag,on,ust,goz-on [--lod 1] [--night]`, sonra PNG'ye **bak**.

| Dosya | Görev |
| --- | --- |
| `model-builder.ts` | dil |
| `mesh-buffer.ts` | köşe birleştirme, kırıklı normal |
| `geometry2d.ts` | üçgenleme, kemer biçimleri, içe öteleme |
| `matrix.ts` / `helpers.ts` | dönüşüm ve vektör yardımcıları |
