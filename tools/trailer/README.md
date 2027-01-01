# The trailer

The film that shows the game. Nothing here is part of the game, and no film, picture or sound made here is committed.

```mermaid
flowchart LR
  F1[shots/*.mjs<br/>place, hour, setup, camera keys] --> S[shots.mjs] --> H[shoot.mjs]
  B[vite build -> dist/<br/>serve.mjs] --> H
  H --> T[stage.mjs<br/>the game, our camera, one step per picture]
  T --> P[path.mjs<br/>Catmull-Rom in game time]
  T --> E[shutter.mjs<br/>several drawn pictures in one:<br/>motion blur, depth of field]
  H --> F[id.mp4, id.json, sheet.jpg]
  O[order.json] --> W[.github/workflows/trailer.yml<br/>one Mac per group]
  W --> H
```

## The camera

```bash
npx vite build
node tools/trailer/shoot.mjs galata-golden --stills 3 --size 640x360 --quality low   # here, with the processor
node tools/trailer/shoot.mjs galata-golden bridge-night -o shots/trailer             # films, 1920x1080 ultra
git push origin HEAD:refs/heads/release/trailer                                       # order.json, on a real card
gh api repos/<owner>/<repo>/actions/runs?branch=release/trailer                       # then .../runs/<id>/artifacts
gh api repos/<owner>/<repo>/actions/artifacts/<id>/zip > trailer-1.zip
```

| Option | Meaning |
| --- | --- |
| `--stills 3` | only so many pictures, evenly spread, and no film |
| `--samples 8` | drawn pictures in one of the film (stills: 4), spread over half of its time as with a shutter of 180 degrees; 1: no shutter, fast, enough to judge a movement |
| `--size 1920x1080`, `--fps 30`, `--quality ultra` | of the film |
| `--scale 1.5` | draws larger and scales down: calmer edges, more time |
| `--url`, `--dist dist` | a running game, or the folder of a build |
| `--real-card` | fails when the browser draws with the processor |
| `--shots file.mjs` | shots of another file |

Every run ends with `sheet.jpg`: a row of pictures per shot, with name and second. Look at that, not at the films.

On a machine without a graphics card three stills take two to three minutes, and the picture is poor: good for trying a setup, not for judging light.

## A shot

```js
'id': {
  at: [lat, lon],                  // the origin of the camera keys
  stand: [east, north],            // where the unseen player waits, metres from `at`
  time: 19.4, weather: 'clear', seconds: 6,
  hud: false,                      // true: the interface of the game over the picture
  setup: async (g) => {},          // `g` of tools/qa/play/session.mjs; ride() and fly() of play/film.mjs work
  after: async (g) => {},          // gives back what `setup` has taken, for the next shot of the same game
  each: (arg, t) => {}, arg,       // runs in the page before every step, several times per picture: write places as functions of t
  follow: 'vehicle',               // or 'player': keys are [right, up, ahead] from it and turn with it
  turn: false,                     // with `follow`: keys are [east, up, north] from it and do not turn
  lag: 0.3,                        // with `follow`: seconds the camera needs to turn after it
  watch: 'vehicle',                // or 'player': the camera stands or moves in the world, `look` is [east, up, north] from the thing
  lens: 0.03, sharp: 4,            // radius of the glass in metres, and the distance that is sharp (usual: the look point)
  samples: 24,                     // a lens wants many, else every lamp behind it falls apart into dots; without one 8 are enough
  focus: [east, north],            // what the streets are loaded around; also 'look' or 'camera' (follows those)
  player: false,                   // is the body seen? default: only with `follow` and `watch`
  preroll: 1,                      // seconds drawn before the first picture; what moves, moves on in them
  camera: [{ t: 0, from: [east, up, north], look: [east, up, north], fov: 40 }],
}
```

Without `follow`, `up` of `from` is metres above the sea. The camera passes every key at its second with no jump in speed; `orbit()` of `path.mjs` makes the keys of a circle.

Before the first picture of a film the whole way is flown once (with `follow` and `watch`: played once and set up again), so streets are there and shaders are written. Stills wait for the streets at each picture instead.
If `focus` is not given and all the look points lie within 300 m of their middle, the streets stay loaded around that middle and nothing pops; else they follow the look point.

`order.json`: `groups` is a list of jobs, each a list of ids or `{ "ids": [...], "stills": 3, "samples": 4 }`; `size`, `fps`, `quality`, `scale`, `stills`, `samples` are for all. Every commit pushed to `release/trailer` is an order of its own; five Macs work side by side.

## Debugging

- `<id>.json` says the card, seconds per picture and `stillCompiling`: pictures taken while a shader was still being written (something may be missing in them).
- A shot that waits very long: the streets around its focus never become ready (`settle` in `stage.mjs` gives up after 90 s).

## The other parts

`graphics/` (titles and drawings), `sound/` (music, sounds, voice text), `cut.json` and `cut.mjs` (the order of everything and the film itself) each have their own README or comments.
