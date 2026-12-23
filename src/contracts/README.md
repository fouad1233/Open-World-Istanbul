# contracts — ortak dil

Yalnız tip içerir, çalışan kod yoktur. Modüller birbirini değil **burayı** tanır; bu yüzden bir modülü silmek veya
baştan yazmak diğerlerini etkilemez.

```mermaid
flowchart LR
  subgraph contracts
    kernel[kernel.ts<br/>modül yaşam döngüsü, GameContext]
    services[services.ts<br/>servis adları → tipler]
    events[events.ts<br/>olay adları → yükler]
    world[world.ts · tile.ts<br/>harita, karo, yol ağı]
    model[model.ts · builder.ts<br/>model verisi ve modelleme dili]
    content[content.ts · vehicles.ts · characters.ts · life.ts<br/>içerik paketleri]
    ext[ext/*.ts<br/>modüllerin eklediği servis ve olaylar]
  end
  ext -. declaration merging .-> services & events
  modules[modules/*] --> contracts
  content2[content/*] --> contracts
  kit[kit] --> contracts
```

| Dosya | İçerik |
| --- | --- |
| `common.ts` | `Vec3`, `LatLon`, `LocalText`, `Unsubscribe` |
| `kernel.ts` | `ModuleManifest`, `GameModule`, `GameContext`, ayarlar, hata ayıklama paneli |
| `services.ts` / `events.ts` | bütün servis ve olay adları |
| `world.ts` / `tile.ts` | dünya servisi, karo verisi, `TileLayer`, yol ağı, raylar |
| `jobs.ts` | işçi havuzu |
| `model.ts` / `builder.ts` | saf model verisi, `ModelBuilderApi` |
| `render.ts` | görüntü, gökyüzü/hava, su, ışık, efekt, model servisleri |
| `physics.ts` / `entities.ts` | fizik ve dünyadaki varlıklar |
| `player.ts` / `ui.ts` / `audio.ts` | oyuncu, kamera, girdi, arayüz, harita işaretleri, ses, radyo |
| `vehicles.ts` / `characters.ts` | araç ve insan katalogları, çalışan örnekler |
| `life.ts` | etkileşim, eşya, dükkân, iç mekân, para, polis, hile, görev, kayıt |
| `content.ts` | semt, simge yapı, raylı hat tanımları |

**Kural:** Var olan alanı değiştirme, yeni ve isteğe bağlı alan ekle. Modülüne özgü servis/olay gerekiyorsa `ext/` kullan.
