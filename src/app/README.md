# app — açılış

`src/main.ts` modül klasörlerini bulur ve çekirdeği çalıştırır. Bu klasör açılış ekranını ve ekran görüntüsü kipini içerir.

```mermaid
flowchart TB
  html[index.html] --> main[main.ts]
  main -->|import.meta.glob manifest.json + index.ts| kernel[Kernel.boot]
  main --> boot[boot-screen.ts<br/>ilerleme çubuğu, hata mesajı]
  kernel --> run[Kernel.run]
  run -->|"?shot"| shot[shot.ts<br/>kamerayı koy, dünya kurulana dek bekle, window.__shot]
  shot --> tool[tools/qa/shot.mjs]
```

Konsolda `owi` çekirdeğin kendisidir: `owi.services.get('player')`, `owi.reports`.
