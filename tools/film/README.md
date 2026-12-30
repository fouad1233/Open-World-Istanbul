# tools/film — from a phone film to measurements on the map

Somebody walks through a real place and films it. These tools give pictures in true colours, the path of the camera, and latitude and longitude of what the pictures show, so that the place can be modelled and compared with the game.

```mermaid
flowchart LR
  F[("film of a walk<br/>(private)")] --> V[film.py<br/>sheet, frame, pair]
  F --> S[path.py solve<br/>pycolmap] --> R[(road folder)]
  C[corners.txt<br/>corners of map buildings] --> X[path.py fix] --> R
  R --> W[path.py view] --> G["npm run shot -- game --tour"] --> V
  R --> P[path.py ground / point] --> M[latitude, longitude, height]
  F -. never enters the repository .-x D[(git)]
```

## Install

```bash
python3 -m pip install numpy Pillow pycolmap      # pycolmap only for `path.py solve`
sudo apt install ffmpeg                           # macOS: brew install ffmpeg
```

## Commands

```bash
python3 tools/film/film.py sheet walk.mp4 -n 30 -o shots/film/sheet.jpg    # also --from 40 --to 80 --every 2
python3 tools/film/film.py frame walk.mp4 57.5 61 -o shots/film            # full size, true colours -> walk-57.5.png
python3 tools/film/film.py pair pairs.txt -o shots/film/pair.jpg           # game above, film below
python3 tools/film/path.py solve walk.mp4 --from 45 --to 137 -o shots/film/road
python3 tools/film/path.py fix shots/film/road corners.txt
python3 tools/film/path.py view shots/film/road 57.5                       # a line for `npm run -s shot -- game --tour`
python3 tools/film/path.py ground shots/film/road 57.5 540 1300
python3 tools/film/path.py point shots/film/road 57.5:540,800 59:610,790
```

`pairs.txt`: a line per pair, `<picture of the game> <film> <second>`.
`corners.txt`: a line per corner of a building of the map, `<lat> <lon> <height above the ground, or -> <second>:<x>,<y> ...`, pixels of the full picture (`frame`). `#` starts a comment.

## One walk, from film to map

Make a sheet of the whole film and choose a stretch of one or two minutes where buildings are in sight. `solve` it (about two minutes for 80 seconds of film on four cores). Take full pictures with `frame` where corners of buildings show, find those corners on openstreetmap.org, and write one line for each with the pixel in every picture that shows it. `fix` sets the path on the map and says how far each corner is off. Then `view` gives the camera of any second as a line for the game's screenshot tour (pass `--size 540x960` to the tour for an upright film), and `pair` puts the game's picture above the film's.

## How far to trust it

- The shape of a solved path is good (decimetres over a minute of walking). Where it lies on the map depends on the corners.
- Take five or more, on **both sides of the walk, near it, seen from places far apart**. Corners in one direction only leave the distance open: small errors per corner and still metres of error. `fix` prints how far the path moves when one corner is left out; believe that number.
- `-` for the height is safer than `0`: the ground at a building is often not at the level of the road.
- `ground` takes the ground as flat, 1.5 m under the phone: good near the camera, poor beyond 20 m.
- Roofs stick out over walls, and the map's outline may be either. Phones with a wide or zoomed lens have not been tried.

## Privacy

Films show real people and number plates. No film, picture or sheet made from them goes into the repository, a commit, an issue or a message. Write output under `shots/` (git ignores it). `solve` deletes its own pictures when it ends.

## Files

| File | What it does |
| --- | --- |
| `film.py` | command line: sheet, frame, pair |
| `path.py` | command line: solve, fix, view, ground, point |
| `video.py` | ffmpeg: size, rotation, frame times |
| `colour.py` | HLG and PQ to sRGB |
| `solve.py` | structure from motion with pycolmap |
| `road.py` | the saved path: camera at a second, rays, points |
| `fit.py` | up direction, walking scale, setting the path on the map |
| `camera.py` | lens, rays, triangulation, ground, similarity |
| `geo.py` | metres and degrees, from `worlds/istanbul/world.json` |
| `film_test.py` | `python3 -m unittest discover -s tools/film -p "*_test.py"` |

**Debugging:** a path with few pictures on it means the film jumps, blurs or faces a blank wall there: solve a shorter stretch. A large error at one corner is nearly always a wrong pixel or the wrong corner of the map.
