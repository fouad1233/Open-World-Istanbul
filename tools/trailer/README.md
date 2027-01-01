# The trailer

The film that shows the game. Nothing here is part of the game, and no film, picture or sound made here is committed.

```mermaid
flowchart LR
  S[shots.mjs<br/>place, hour, setup, camera keys] --> H[shoot.mjs]
  B[vite build -> dist/<br/>serve.mjs] --> H
  H --> T[stage.mjs<br/>the game, our camera, one step per picture]
  T --> P[path.mjs<br/>Catmull-Rom in game time]
  H --> F[ffmpeg<br/>id.mp4 or id.jpg, id.json]
  O[order.json] --> W[.github/workflows/trailer.yml<br/>one Mac per group]
  W --> H
```

## The camera

```bash
npx vite build
node tools/trailer/shoot.mjs galata-golden --stills --size 640x360 --quality low     # here, with the processor
node tools/trailer/shoot.mjs galata-golden bridge-night -o shots/trailer             # films, 1920x1080 ultra
git push origin HEAD:refs/heads/release/trailer                                       # order.json, on a real card
gh api repos/<owner>/<repo>/actions/runs?branch=release/trailer                       # then .../runs/<id>/artifacts
gh api repos/<owner>/<repo>/actions/artifacts/<id>/zip > trailer-1.zip
```

| Option | Meaning |
| --- | --- |
| `--stills` | only the first, middle and last picture, one above the other in `<id>.jpg` |
| `--size 1920x1080`, `--fps 30`, `--quality ultra` | of the film |
| `--scale 1.5` | draws larger and scales down: calmer edges, more time |
| `--url`, `--dist dist` | a running game, or the folder of a build |
| `--real-card` | fails when the browser draws with the processor |
| `--shots file.mjs` | shots of another file |

On this kind of machine here (no graphics card) a run of three stills takes two to three minutes per shot, and one command must stay under five: one shot at a time.

## A shot

```js
'id': {
  at: [lat, lon],                  // the origin of the camera keys
  stand: [east, north],            // where the unseen player waits, metres from `at`
  time: 19.4, weather: 'clear', seconds: 6,
  hud: false,                      // true: the interface of the game over the picture
  setup: async (g) => {},          // `g` of tools/qa/play/session.mjs; ride() and fly() of play/film.mjs work
  each: (arg, t) => {}, arg,       // runs in the page before every step
  follow: 'vehicle',               // or 'player': keys are [right, up, ahead] from it and turn with it
  focus: [east, north],            // what the streets are loaded around; also 'look' or 'camera' (follows those)
  player: false,                   // is the body seen? default: only with `follow`
  preroll: 1,                      // seconds drawn before the first picture; what moves, moves on in them
  camera: [{ t: 0, from: [east, up, north], look: [east, up, north], fov: 40 }],
}
```

Without `follow`, `up` is metres above the sea. The camera passes every key at its second with no jump in speed; `orbit()` of `path.mjs` makes the keys of a circle.

Before the first picture the whole way is flown once (with `follow`: played once and set up again), so streets are there and shaders are written.
If `focus` is not given and all the look points lie within 300 m of their middle, the streets stay loaded around that middle and nothing pops; else they follow the look point.

`order.json`: `groups` is a list of jobs, each a list of ids or `{ "ids": [...], "stills": true, "scale": 1.5 }`; `size`, `fps`, `quality`, `scale`, `stills` are for all.

## Debugging

- `<id>.json` says the card, seconds per picture and `stillCompiling`: pictures taken while a shader was still being written (something may be missing in them).
- A shot that waits very long: the streets around its focus never become ready (`settle` in `stage.mjs` gives up after 90 s).

## The other parts

`graphics/` (titles and drawings), `sound/` (music, sounds, voice text), `cut.json` and `cut.mjs` (the order of everything and the film itself) each have their own README or comments.
