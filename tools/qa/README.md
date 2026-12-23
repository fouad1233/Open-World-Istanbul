# tools/qa — göz ve denetim

```mermaid
flowchart LR
  shot[shot.mjs] --> model[model: tek model] & game[game: oyunda bir yer] & page[page: herhangi bir sayfa] --> png[(PNG + JSON)]
  type[typecheck.mjs] --> tip[yalnız istenen yolun hataları]
  check[check.mjs] --> kural[README + diyagram, sınırlar, manifest ↔ kod, dosya boyu]
```

```bash
npm run -s shot -- model src/content/vehicles/x/index.ts --views on-sag,arka-sol,sag,ust
npm run -s shot -- game --at 41.0054,28.9768 --heading 20 --height 1.7 --time 18 -o shots/meydan.png
npm run -s shot -- game --eval "owi.services.get('player').health"
npm run -s typecheck -- src/modules/engine/sky
npm run -s check -- src/modules/engine/sky
```

`check.mjs` sınırları: `contracts` hiçbir şeyi, `core` yalnız `contracts`'ı, `kit` yalnız `contracts` ve `core`'u; modül ve içerik klasörleri yalnız bu üçünü import eder.
