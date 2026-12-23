# preview — the map without the game

```mermaid
flowchart LR
  Q[query string] --> P[preview.ts<br/>fake world and player] --> K[real kernel, ui, hud, menus, map] --> S[picture]
```

```bash
P=src/modules/ui/map/preview/preview.html
npm run -s shot -- page $P --query "at=41.0256,28.9741&open&scale=1&select&seen=Beyoğlu,Fatih" --size 1280x720
npm run -s shot -- page $P --query "sheet=41.02,29,30,day;41.0258,28.9743,0.7,night" --size 1600x800
```
All parameters are listed at the top of `preview.ts`.
