# core/math

```mermaid
flowchart LR
  rng[rng.ts<br/>SeededRng, hash32, hash2] --> her[aynı tohum → aynı şehir]
  geo[geo.ts<br/>GeoFrame, headingToYaw, tileKey] --> harita[enlem/boylam ↔ metre]
  hash[spatial-hash.ts] --> yakin[yakındakini bul]
  line[polyline.ts] --> yol[çizgi boyunca ilerle]
  scalar[scalar.ts<br/>clamp, lerp, damp, açı farkı] --> her2[her yer]
```

`Math.random()` dünya içeriğinde yasaktır: aynı karo her açılışta aynı görünmelidir. `ctx.rng('ad')` veya `hash2(x, z)` kullan.
`headingDeg` (veri dosyaları): 0 = kuzey, saat yönünde. `yaw` (kod): 0 = −Z, saat yönünün tersine. Dönüşüm: `headingToYaw`.
