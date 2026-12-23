# kit — ortak üretim araçları

İçerik (semt, araç, eşya) yapan herkesin kullandığı araç kutusu. Oyunun durumunu bilmez.

```mermaid
flowchart LR
  subgraph kit
    model[model<br/>ModelBuilder: modelleme dili]
    materials[materials<br/>malzeme tablosu, dokular]
    render[render<br/>ModelData → three.js]
    world[world<br/>karo çözücü, zemin tablosu]
    kits[ottoman, bridge, props...<br/>hazır yapı parçaları]
  end
  kits --> model --> materials
  render --> model & materials
  content[content/*] --> kits & model
  modules[modules/*] --> render & world
```

| Klasör | İçerik |
| --- | --- |
| [`model`](model/README.md) | **Her modelin yazıldığı dil ve özeti** |
| [`materials`](materials/README.md) | malzeme adları, renkleri, dokuları |
| [`render`](render/README.md) | paylaşılan malzemeler, gece/ıslaklık/kar değişkenleri |
| [`world`](world/README.md) | karo açma, arazi yüksekliği, temizleme bölgeleri |

Yeni bir yapı ailesi (ör. `kit/ottoman`) kendi klasöründe, yalnız `ModelBuilderApi` alan saf fonksiyonlar olarak yazılır.
