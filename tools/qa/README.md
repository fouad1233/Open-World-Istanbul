# tools/qa — eyes and checks

```mermaid
flowchart LR
  play[play.mjs<br/>plays with real keys: walk, drive, fly, swim, cheat, map] --> steps[play/<br/>the steps] --> said[ok or FAIL per step]
  play --> film[play/film.mjs, film/analyse.py<br/>films rides and flights, finds what pops, blinks, floats]
  shot[shot.mjs] --> model[model: one model] & game[game: a place in the game] & page[page: any page] --> png[(PNG + JSON)]
  prof --> card[profile-card.mjs, profile-wgsl.mjs<br/>operations and texture reads by material]
  prof --> tri[profile-triangles.mjs<br/>triangles and draw calls by pass and module]
  prof[profile.mjs<br/>build, start, walk, drive, fly] --> moves[profile-moves.mjs<br/>moves the player, counts shaders and messages]
  prof --> read[profile-read.mjs<br/>source maps, modules, jobs, long tasks] --> times[times per module<br/>before -> now]
  type[typecheck.mjs<br/>one compiler run serves everybody] --> own[errors of the given path only]
  report[report.mjs<br/>what is due for this branch] --> check & type & tests[vitest] --> md[(shots/report.md)]
  check[check.mjs] --> rules[README + diagram, borders, manifest ↔ code, file length]
```

```bash
npm run -s shot -- model src/content/vehicles/x/index.ts --views front-right,back-left,right,top
npm run -s shot -- game --at 41.0054,28.9768 --heading 20 --height 1.7 --time 18 -o shots/square.png
npm run -s shot -- game --at 41.0054,28.9768 --draft            # small, low quality, three times faster: for work in progress
npm run -s shot -- game --tour views.txt --draft -o shots/walk.png        # several places in one session, start-up counts once; one view per line:
#   square  at=41.0054,28.9768 heading=20 height=1.7 time=18              saved as shots/walk-square.png
#   square-off  at=41.0054,28.9768 heading=20 height=1.7 time=18 set=ambient_occlusion:0;bloom:0       switches of the F3 panel, for a look with and without
npm run -s shot -- game --vehicles taxi,city-bus --at 41.00655,28.97560 --heading 110      # these vehicles side by side, boats on the nearest water
npm run -s shot -- game --eval "owi.services.get('player').health"
npm run -s play -- --steps start,body,cars,craft -o /tmp/play    # before a release: everything the body of the player does, see play/README.md
npm run -s play -- --quality medium --steps start,film-drive -o /tmp/f/a && python tools/qa/film/analyse.py /tmp/f/a-drive      # a film in even game time, and what is wrong in it
npm run -s profile -- --walk 300 --json before.json            # where the start and the frames spend their time; later --against before.json
npm run -s typecheck -- src/modules/engine/sky
npm run -s check -- src/modules/engine/sky
npm run -s report                                              # all that is due for a branch, and the report for its pull request: report/README.md
```

`shot` and `play` never keep a command waiting for more than four minutes. `NOT READY ... --wait shot-1234` means: the picture is still being made and keeps its place in the queue; do something else, then run the printed command.

A picture of the complete game costs about a minute on a software renderer. `--only jobs,render,environment,lights,world,terrain,streets,buildings` (plus what you test) and `--draft` make it five times cheaper.

`profile --triangles` counts what the renderer hands to the card at ten places and three presets, by pass and module (`--json`, `--against` as above; results in [`docs/performance.md`](../../docs/performance.md)).

`profile` builds the game without minifying and opens it with processor profilers on the page and in every worker. The graphics card is left out (`--draw` brings the software one back), so only our own code and three.js count. The profiler counts wall time while a thread is busy: on a shared machine only the lines called "real processor time" can be compared between two runs, or two builds in turn: `--dist new --versus old`. The walk (`--walk 300`) follows the red tram through Istiklal Street with real keys, the drive (`--drive 2000`) leads a taxi along Barbaros Boulevard at 80 km/h, the flight (`--fly 2000`) a helicopter over the Bosphorus at 200 km/h. Their long tasks are listed with the processor time from the browser's own trace, so other programs on the machine do not count; what they consist of comes from the profiler and is scaled to it. `--mbit 50 --ping 30` slows all files down together.

Borders in `check.mjs`: `contracts` imports nothing, `core` only `contracts`, `kit` only `contracts` and `core`; module and content folders only these three.
