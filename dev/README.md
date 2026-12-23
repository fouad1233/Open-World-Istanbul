# dev — geliştirme sayfaları

```mermaid
flowchart LR
  T["npm run -s shot -- model dosya.ts"] --> V[viewer.html + viewer.ts] --> K[kit: buildModel + createModel] --> P[PNG]
  I[geliştirici tarayıcısı] -->|"/dev/viewer.html?src=/src/..."| V
```

`viewer.html?src=/src/content/vehicles/x/index.ts&views=on-sag,arka-sol&lod=1&night` tek modeli gösterir; `shot` yoksa fareyle döndürülür.
Varsayılan dışa aktarım `build(b, { lod })` içeren her nesneyi (simge yapı, araç, iç mekân) veya düz fonksiyonu açar. Turuncu figür 1,75 m boyundadır.
