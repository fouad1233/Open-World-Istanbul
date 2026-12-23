# kit/render

`ModelData`'yı three.js nesnesine çevirir. Her çizim sınıfı için **tek** malzeme vardır.

```mermaid
flowchart LR
  D[ModelData] --> M[model-mesh.ts<br/>createModel, ModelAsset] --> O[(Group)]
  G[globals.ts<br/>zaman, gece, ıslaklık, kar, güneş, rüzgâr] --> C[materials.ts<br/>classMaterial]
  C --> M
  S[signs.ts<br/>yazı → doku] --> M
  ENV[environment modülü] -->|her kare yazar| G
```

| Sınıf | Nerede |
| --- | --- |
| `solid` | duvar, taş, metal |
| `glass` | saydam cam |
| `paint` | araç boyası: rengi nesneden gelir (`setPaint`) |
| `foliage` | iki yüzlü yaprak |
| `sign` | yazılı yüzey |

Modüller genelde bunu doğrudan değil `models` servisi üzerinden kullanır. Kendi gölgelendiricini yazıyorsan `globals` değişkenlerini oku: gece ve yağmur kendiliğinden çalışır.
