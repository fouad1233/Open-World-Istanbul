# core — çekirdek

Oyunun türünden habersiz temel: modülleri başlatır, olayları dağıtır, matematik ve veri okur. three.js içermez.

```mermaid
flowchart TB
  main[src/main.ts] --> kernel
  subgraph core
    kernel[kernel<br/>sıralama, döngü, hata yalıtımı]
    math[math<br/>rastgele sayı, coğrafya, uzamsal arama]
    columns[columns<br/>ikili sütun dosyaları]
    jobs[jobs<br/>işçi görevi tanımı]
  end
  kernel --> modules[modules/*]
  math --> kit & modules
  columns --> kit[kit/world]
  jobs --> modules
```

| Klasör | Ne zaman bakılır |
| --- | --- |
| [`kernel`](kernel/README.md) | modül neden başlamadı, hangi sırada çalışıyor |
| [`math`](math/README.md) | tohumlu rastgelelik, enlem/boylam dönüşümü, yakınlık araması |
| [`columns`](columns/README.md) | `.owt` / `.owc` dosyaları |
| [`jobs`](jobs/README.md) | işi ana iş parçacığından çıkarmak |
