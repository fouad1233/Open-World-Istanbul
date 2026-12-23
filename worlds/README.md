# worlds — dünya tanımları

```mermaid
flowchart LR
  ground[ground.json<br/>zemin sınıfları] --> geo[tools/geo] & kit["@kit/world"]
  ist[istanbul/world.json<br/>merkez, sınır, doğuş noktası] --> geo & world[world modülü]
  yeni[ankara/world.json ...] -. sonraki şehir .-> geo
```

Yeni şehir = yeni klasör. Her dünya kendi yerel metre eksenini kullanır; derlenmiş dosyalar `public/worlds/<id>/` altındadır.
`ground.json` satır sırası karo dosyalarına yazılır: yalnız **sona** ekle.
