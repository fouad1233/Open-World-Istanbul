# src — oyun

```mermaid
flowchart TB
  main[main.ts + app] --> core[core<br/>çekirdek]
  core --> E & G & U
  subgraph modules[modules — tak-çıkar]
    E[engine<br/>görüntü, dünya, fizik, ses]
    G[gameplay<br/>oyuncu, araç, insan, dükkân, polis]
    U[ui<br/>ekran, harita, menü]
  end
  subgraph content[content — veri ve modeller]
    D[districts] & V[vehicles] & P[characters] & S[shops, items, interiors] & R[radio] & C[cheats, missions]
  end
  kit[kit<br/>modelleme dili, malzeme, karo] --> content & modules
  content --> modules
  contracts[contracts<br/>tipler] -.-> core & kit & modules & content
```

| Klasör | Soru |
| --- | --- |
| [`contracts`](contracts/README.md) | Hangi servis, olay ve tipler var? |
| [`core`](core/README.md) | Modüller nasıl başlar, çalışır, kapanır? |
| [`kit`](kit/README.md) | Nasıl model yazarım, hangi malzeme var? |
| `modules/<katman>/<ad>` | Bir özelliğin kodu. Klasörü sil: özellik gider, oyun çalışır |
| `content/<tür>/<ad>` | Bir içerik parçası: semt, araç, dükkân, radyo... |
| [`app`](app/README.md) | Açılış ve ekran görüntüsü kipi |
