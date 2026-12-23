# kit/materials

Şehirdeki her yüzeyin tek tablosu. Modelci yalnız **ad** yazar (`b.mat('lead')`), doku ve pürüz buradan gelir.

```mermaid
flowchart LR
  T[table.ts<br/>ad → doku, ölçek, renk, pürüz, metal, ışıma] --> B[ModelBuilder: köşe başına malzeme numarası]
  T --> S[kit/render: doku dizisinden okur]
  S --> D[bir sınıf = bir malzeme = az çizim çağrısı]
```

Sık kullanılanlar: sıva `plaster plaster-worn stucco-white concrete` · taş `limestone ashlar-rough marble granite basalt rubble-wall` ·
tuğla `brick brick-byzantine brick-old` · çatı `roof-tile roof-tile-old lead copper-green roof-felt` · metal `steel chrome brass gold iron-black metal-painted rust corrugated` ·
ahşap `wood-painted wood-weathered wood-dark wood-light wood-deck` · zemin `asphalt cobble paving-slab plaza-stone kerb grass dirt gravel sand rock` ·
süs `iznik mosaic fabric canvas-awning leather carpet tile-white parquet plastic rubber` · cam `glass glass-dark window curtain-wall stained-glass` ·
ışık `lamp led-white led-red led-amber led-green neon glass-lit` · araç `paint paint-2 headlight taillight indicator carbon` · bitki `bark hedge leaves leaves-cypress leaves-judas`.

Yanlış ad yazılırsa hata benzer adları önerir. Tam liste: `table.ts`. Sıra dosya biçiminin parçası değildir, serbestçe eklenebilir.
