# tools

```mermaid
flowchart TB
  geo[geo<br/>OSM + yükseklik → dünya dosyaları] --> pub[(public/worlds)]
  atlas[atlas<br/>proje veritabanı: ne nerede?] --> agent[geliştirici / ajan]
  qa[qa<br/>ekran görüntüsü, tip ve mimari denetimi] --> agent
  lib[lib<br/>ortak geliştirme sunucusu] --> qa
```

| Komut | İş |
| --- | --- |
| `npm run -s atlas -- help` | projeyi ve haritayı sorgula |
| `npm run -s shot -- model/game ...` | gör |
| `npm run -s typecheck -- <yol>` | yalnız kendi klasörünün tip hataları |
| `npm run -s check -- <yol>` | mimari kurallar |
| `python tools/geo/...` | haritayı yeniden derle |
