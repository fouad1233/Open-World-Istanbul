# tools/lib

```mermaid
flowchart LR
  A[shot.mjs] & B[diğer araçlar] --> D["devServer()<br/>5173'te çalışanı bul ya da başlat"] --> V[Vite]
  A --> S["browserSlot()<br/>makinede en çok 3 tarayıcı"]
```

Aynı anda çalışan onlarca araç tek sunucuyu paylaşır. Durum klasörü: sistem geçici klasöründe `owi-5173`; günlük `vite.log`.
