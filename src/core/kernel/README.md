# core/kernel

Modülleri `manifest.json` içindeki `requires` / `provides` bilgisine göre sıralar, başlatır ve her karede çağırır.

```mermaid
sequenceDiagram
  participant M as main.ts
  participant K as Kernel
  participant X as Modül
  M->>K: boot()
  K->>K: planModules: sırala, eksik servisi olanı atla
  K->>X: init(ctx) — servisini kaydet
  K->>X: start(ctx) — herkes hazır
  loop her kare
    loop 60 Hz
      K->>X: fixedUpdate → physicsStep → postFixedUpdate
    end
    K->>X: update → lateUpdate → render
  end
  X--xK: hata atarsa
  K->>K: kaydet; 240 karede 10 hatada modülü kapat, oyun sürsün
```

| Dosya | Görev |
| --- | --- |
| `kernel.ts` | `boot`, `step`, `run`, `stopModule`, `reports` |
| `module-graph.ts` | bağımlılık sırası, `only` / `disable` süzgeci |
| `event-bus.ts` / `service-registry.ts` | olaylar ve servisler, anlaşılır hata mesajları |
| `settings.ts` | kalıcı oyuncu ayarları |
| `debug-registry.ts` | F3 panelinde görünen değer, düğme, sürgüler |
| `logger.ts` | kapsamlı günlük |

Hata ayıklama: adres çubuğunda `?only=a,b` (bağımlılıkları da gelir), `?disable=x`, `?log=debug`; konsolda `owi.reports`.
