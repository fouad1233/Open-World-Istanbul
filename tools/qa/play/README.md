# tools/qa/play — the steps of the play test

```mermaid
flowchart LR
  play[../play.mjs<br/>start, menus, map, city] --> S[session.mjs<br/>keys, game time, pictures]
  play --> screens[screens.mjs<br/>every screen, by finger] --> S
  play --> body[body.mjs<br/>on two legs] & cars[cars.mjs<br/>doors, driving, crashes, a bike] & craft[craft.mjs<br/>boat, helicopter, plane, parachute]
  body & cars & craft --> S
  play --> touch[touch.mjs<br/>all of it with real fingers] --> S
  play --> desk[desk.mjs<br/>every screen, by mouse and keys] --> S
  play -. "--program" .-> tab[native/tab.mjs<br/>the program without a browser] --> S
  S -- "keyboard" --> G[(the game)]
  S -- "kernel.step(1/30), nothing drawn" --> G
  G -- "numbers, a few drawn frames" --> S
```

After the start the frame loop of the game is halted. `run(seconds)` steps the kernel by hand with drawing held back, so a minute of play costs a few seconds and gives the same numbers on every machine; `picture(name)` draws five frames and saves them.

| File | Steps |
| --- | --- |
| `body.mjs` | `gaits`, `jump`, `crouch`, `stairs`, `slope`, `swim`, `fall`, `death`, `cameras`, `pause` |
| `cars.mjs` | `doors`, `steal`, `seats`, `dashboard`, `track`, `handling`, `crash`, `roof`, `bike`, `views` |
| `craft.mjs` | `boat`, `helicopter`, `plane`, `bail`, `parachute` |
| `desk.mjs` | `d-hud`, `d-settings`, `d-controls`, `d-cheats`, `d-missions`, `d-statistics`, `d-saves`, `d-map`, `d-phone`, `d-bag`, `d-dialog`, `d-shop`, `d-photo`: opened, used and left again with mouse and keys, a picture of each; `d-traffic` only for a program |
| `screens.mjs` | with `--phone`: `s-start`, `s-upright`, `s-hud`, `s-drive`, `s-pause`, `s-settings`, `s-map`, `s-phone`, `s-shop`...; measures letters, targets and overlaps at 360 and 300 px |
| `touch.mjs` | with `--phone`, fingers only: `touch-walk`, `-moves`, `-car`, `-bike`, `-water`, `-helicopter`, `-plane`, `-parachute`, `-weapon`, `-use` |

```bash
npm run -s play -- --steps start,body                  # a whole group
npm run -s play -- --steps start,doors,roof -o /tmp/x  # single steps, in any order
npm run -s play -- --program native/.game --steps start,desk,body,cars,craft      # all of it in the program without a browser
```

## A new step

`--stay 180` keeps the game open while you write: `echo jump,swim > /tmp/x.next` plays these steps, read fresh from the disk, in the same session; `start` loads the page again.

`async name(g) { ...; return [ok, 'what was measured'] }` in the file it belongs to. Begin with `await g.go(place, heading)`: it puts a healthy player there at two in the afternoon and throws away the vehicles of the step before, so every step stands on its own. Keys go through `g.tap('enter-exit')` and `g.hold(['throttle', 'steer'], () => g.run(2))`, with the names of the actions, not of the keys. `g.watch(seconds, sample)` returns one sample per step.

Traps: functions given to `run`, `watch` and `eval` run in the page and see nothing of their file; `window.__qa` has the helpers. Vehicles of `__qa.car` are removed by the next `go`, stolen ones belong to the traffic.
