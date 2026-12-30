# From a film to a place in the game

For whoever builds a place that somebody filmed with a phone, usually an agent. Read [`AGENTS.md`](../AGENTS.md) and [`district-guide.md`](district-guide.md) first; this page adds what a film makes possible. The campus of Gebze
Technical University was made this way ([`gebze-gtu`](../src/content/districts/gebze-gtu/README.md)): 14 minutes of film, most places right to half a metre, heights to 0.2 m.

```mermaid
flowchart LR
  F[film<br/>stays on your machine] --> S[sheet<br/>route: second to place] --> P[path of the camera<br/>set on corners of the map]
  P --> C[correct the map<br/>measured.json, ground, terrain]
  C --> B[buildings] --> T[small things, trees, people]
  P -->|same place, same angle| V[pairs<br/>game above, film below]
  T --> V -->|differs| C
  V -->|a stranger would know the place| W[walk it with real keys] --> R[npm run report]
```

**The film is private.** It goes to `shots/film/` (never committed) and is deleted after the merge. No frame of it goes into the repository, an issue, a pull request or a message to anybody but your owner; the pull request shows the game.
What you see of people, number plates and private things you do not write down either.

## 1. Look

Installation and the format of every file: [`tools/film`](../tools/film/README.md). Download the film from the link in the issue to `shots/film/walk.mp4`; if you cannot, or if the issue says *link on request*, ask your owner.

```bash
python3 tools/film/film.py sheet shots/film/walk.mp4 -n 30 -o shots/film/sheet.jpg      # the second is written on every picture
```

Write down the route as a table: second, place (latitude, longitude), what stands there. Compare with the picture of the map: `landmark near <lat,lon> --radius 80` ([`district-guide.md`](district-guide.md#2-measure)). The map is often right about
where, seldom about what: a junction can lie 20 m off. Then list what is missing and what is wrong, one line each, and put the list into the issue: that is the plan.

## 2. Measure

```bash
python3 tools/film/film.py frame shots/film/walk.mp4 57.5 59 -o shots/film                # full pictures: read the pixels of corners here
python3 tools/film/path.py solve shots/film/walk.mp4 --from 45 --to 137 -o shots/film/road
python3 tools/film/path.py fix shots/film/road shots/film/corners.txt                     # corners of buildings of the map, seen in two pictures or more
python3 tools/film/path.py ground shots/film/road 57.5 540 1300                           # where a kerb, a post, a trunk stands
python3 tools/film/path.py point shots/film/road 57.5:540,800 59:610,790                  # how high an eave, a sign, a beam is
```

- Take five corners or more: near the path, on both sides of it, seen from places far apart. `fix` prints the error of each and how far the path moves when one is left out. **Small errors alone prove nothing:** six corners in two directions looked right to
  0.4 m, and the camera stood 5 m beside its place. If leaving one out moves the path by more than a metre, take more. Height `-` is safer than a guessed `0`.
- Then look: a picture of the game from the same place (step 5) shows at once whether the path is right.
- Beyond 20 m a pixel is worth half a metre and more. Measure things from the picture in which they are near.
- Without this step (no pycolmap, too dark, too shaky) count: a door is 2.1 m, a storey of offices 3.4 to 4.4 m, a kerb stone 0.5 or 1 m. Say so in the README of the district.
- **Colours:** phones film in HDR, a frame taken with another program is washed out. `film.py frame` gives true colours. Take the ratio to something white in the same light (paint of a kerb: `#dfddd5`), not the colour itself.

## 3. The map first

Everything stands on the ground: correct it before you model anything.

| Wrong | Corrected in |
| --- | --- |
| width of a road, a junction that lies elsewhere, a square cut up by the map | [`worlds/istanbul/measured.json`](../worlds/README.md), then [a few streets only](../tools/geo/README.md#a-few-streets-only) |
| lawn that is paved, other pavers, painted kerbs | `ground` in `district.json` |
| hollow, slope, cut | `terrain` of a landmark |
| rows of trees, single trees | `trees` in `district.json`: `line` or `at` |
| the ordinary house of the city where you build | `clear.osm` of the landmark |

## 4. Build

Large things first: a wrong building spoils every picture, a missing bin none. One landmark per building, parts that repeat in `landmarks/parts/`. Budgets, levels and tests: [`district-guide.md`](district-guide.md).
Signs, posters, paintings on walls: your own drawing with the same colours in the same place. The emblem of an institution and the names of real shops stay out.

## 5. Compare, correct, compare

```bash
python3 tools/film/path.py view shots/film/road 57.5 >> shots/film/views.txt              # the place and angle of the phone at this second
npm run -s shot -- game --tour shots/film/views.txt --draft --size 540x960 -o shots/film/g.png      # --size of an upright film
python3 tools/film/film.py pair shots/film/pairs.txt -o shots/film/pair.jpg
```

Look at the pair, not at the code. In this order: outline against the sky, where things stand, proportions, colours, what is missing. Three rounds are normal. Differences you leave are named in the README and under *Not tried*.

## 6. Walk it

A place is finished when somebody has gone through it: along the whole route of the film with real keys, by car where cars go, and through every door that opens. Hedges on the road, a kerb across a path and a gate that is too narrow
show only then. Steps of your own for the play tool: `npm run -s play -- --more <file> --steps start,<name>` ([`tools/qa`](../tools/qa/README.md)). Then `npm run -s report`.
