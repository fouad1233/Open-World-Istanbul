# tools/qa — eyes and checks

```mermaid
flowchart LR
  shot[shot.mjs] --> model[model: one model] & game[game: a place in the game] & page[page: any page] --> png[(PNG + JSON)]
  type[typecheck.mjs<br/>one compiler run serves everybody] --> own[errors of the given path only]
  check[check.mjs] --> rules[README + diagram, borders, manifest ↔ code, file length]
```

```bash
npm run -s shot -- model src/content/vehicles/x/index.ts --views front-right,back-left,right,top
npm run -s shot -- game --at 41.0054,28.9768 --heading 20 --height 1.7 --time 18 -o shots/square.png
npm run -s shot -- game --at 41.0054,28.9768 --draft            # small, low quality, three times faster: for work in progress
npm run -s shot -- game --tour views.txt --draft -o shots/walk.png        # several places in one session, start-up counts once; one view per line:
#   square  at=41.0054,28.9768 heading=20 height=1.7 time=18              saved as shots/walk-square.png
npm run -s shot -- game --eval "owi.services.get('player').health"
npm run -s typecheck -- src/modules/engine/sky
npm run -s check -- src/modules/engine/sky
```

A picture of the complete game costs about a minute on a software renderer. `--only jobs,render,environment,lights,world,terrain,streets,buildings` (plus what you test) and `--draft` make it five times cheaper.

Borders in `check.mjs`: `contracts` imports nothing, `core` only `contracts`, `kit` only `contracts` and `core`; module and content folders only these three.
