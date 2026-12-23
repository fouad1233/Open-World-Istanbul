# jobs — iş havuzu

Ağır hesap web işçilerinde, kısa ana iş parçacığı görevleri kare bütçesi içinde çalışır; akış sırasında takılma olmaz.

```mermaid
flowchart LR
  A[herhangi bir modül] -->|"run('modül/ad', girdi)"| Q[öncelik sırası] --> P[pool.ts<br/>2-6 işçi] --> W[worker.ts] --> J[modüllerin jobs/*.ts dosyaları]
  A -->|"main(() => sahneye ekle)"| M[main-queue.ts<br/>oyunda 3 ms, duraklamada 14 ms] --> K[kare]
```

- `signal` verilirse, karo görünmez olunca bekleyen iş düşer.
- İşçi çökerse yenisi açılır, yalnız o iş hata döner.
- `?budget=20` ana iş bütçesini değiştirir. F3 panelinde kuyruk uzunlukları görünür.
