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
  F --> C[cut.mjs, timeline.mjs]
  J[cut.json] --> C
  G[graphics/<br/>titles, map, screens] --> C
  A[sound/<br/>mix.wav] --> C --> V[film-tr.mp4, film-en.mp4]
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

## The cut

`cut.json` is the film: `parts` one after the other (a clip or a painted piece, from which of its seconds it begins, a jump towards us, a flash, a colour), `over` what lies above them (`until` ends it with the picture), `events` every sound. All times are seconds of the film and stand on beats of `sound/beats.json`.

```bash
node tools/trailer/cut.mjs --media <folder> --list                    # what is missing or too short
node tools/trailer/cut.mjs --media <folder> --draft --sheet all.jpg   # half the size in a minute; two pictures a second to look at
python3 tools/trailer/sound/mix.py --out <folder>/sound
node tools/trailer/cut.mjs --media <folder> --lang tr -o film-tr.mp4
```

The folder holds `clips/<shot>.mp4`, `graphics/` and `sound/mix.wav`; finished parts lie in `parts/` and are used again as long as nothing in them has changed. Three painted pieces hold clips and have to be painted when one of those is new: `hook` (`hook-sunrise`), `code` (`ortakoy-grey`, `ortakoy-finished`), `devices` (`ride-laptop`, `ride-window`, `ride-phone`).

What we have learned about the content: never "all of Istanbul" (the map ends in the west at Küçükçekmece; Esenyurt, Beylikdüzü, Büyükçekmece, Silivri and Çatalca are missing), but "both sides of Istanbul"; no aeroplane of an air force near the Bosphorus Bridge and no explosion near a mosque (both touch what has really happened in this city), and within the first two seconds one must see that it is a game.

## The upright film

`reel.json` is the same film for a phone held upright: 1080 x 1920, 60.0 seconds (so it also fits into one story), its own shots (`shots/tall*.mjs`), its own edit of the music, and at the end a field for comments in which "link" is typed. Most people watch without sound, so every spoken line stands on the picture too. The big words stand in the upper third, the hero in the middle; the lowest fifth and the right edge belong to the buttons of the app that shows it.

```bash
node tools/trailer/shoot.mjs tall-galata --size 1080x1920 -o <folder>
node tools/trailer/graphics/paint.mjs words --size 1080x1920 --set word=claim -o <folder>/graphics/words/claim-tr.mov   # upright paper by the size alone
python3 tools/trailer/sound/mix.py --edit reel --voice voice-tr-reel.wav --out <folder>/sound
node tools/trailer/cut.mjs --cut tools/trailer/reel.json --media <folder> -o reel-tr.mp4
```

`graphics/turn.mp4` is `code` with both Ortaköy films, painted with `--seconds 1.55 --set write=-1,-0.6 --set wipe=0.42,1`; `graphics/devices.mp4` is `devices` with `ride-laptop@2.6`, `ride-window@1.5` and `ride-phone@3`, the wide clips.

## Debugging

- `<id>.json` says the card, seconds per picture and `stillCompiling`: pictures taken while a shader was still being written (something may be missing in them).
- A shot that waits very long: the streets around its focus never become ready (`settle` in `stage.mjs` gives up after 90 s).

## The other parts

`graphics/` (titles and drawings), `sound/` (music, sounds, text for a voice) and `shots/` (what is filmed) have a README of their own. `timeline.mjs` turns `cut.json` into whole pictures and is tested.
