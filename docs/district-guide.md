# District guide

For everybody who builds one of the 109 pieces of Istanbul in [`worlds/istanbul/pieces.json`](../worlds/istanbul/pieces.json). Read `AGENTS.md`, then this file; nothing else is needed to start.
A finished sample: [`src/content/districts/sultanahmet`](../src/content/districts/sultanahmet/README.md).

```mermaid
flowchart LR
  P[pieces.json<br/>your piece] --> M[measure<br/>map ids, centre, heading, size]
  F[facts and photographs<br/>ref.py] --> M
  M --> J[district.json] --> G[game]
  M --> L[landmarks/*.ts] --> V[views: form] --> N[plan: place] --> S[shot: material, light, street] --> C[tests, README, commit]
  V -->|wrong| L
  N -->|wrong| J
  S -->|wrong| L
```

**What is there already.** The map draws every street, building, tree and shop of your piece by itself, in the style you set. You add what makes the place unmistakable: its landmarks in their real
shape, its colours, its people, its small things. Five excellent landmarks beat fifteen boxes. Start with the one everybody knows.

## 1. Files

```
src/content/districts/<id>/          <id> exactly as in pieces.json
  district.json                      data: loaded at start, no comments allowed
  landmarks/<landmark>.ts            one file per landmark, default export { build, ... } satisfies LandmarkBuilder
  landmarks/README.md                one mermaid diagram and a few lines: what is where
  landmarks.test.ts                  copy it from the sample and leave its `LARGE` list empty (`{}`); it checks every landmark at all three levels. If a ready preset of a kit is over the budget, enter the numbers the test reports for it there and say so in your README
  README.md                          what the piece shows, diagram, file table, sources of the measurements, known gaps
```

Everything is found by folder scan: no list to edit, no import to add. Helpers shared by your landmarks go to `landmarks/parts/` (with a README). Never import from another district.

## 2. Measure

Do not guess positions. These commands read the compiled map, need no browser and take seconds (all of them: [`tools/README.md`](../src/modules/engine/landmarks/tools/README.md)).
Every command prints where its picture went (`shots/landmark-*.png`, or `-o /somewhere/else.png`): **open it with your image tool**. A second `views` of the same landmark overwrites the first.

```bash
landmark() { node --no-warnings src/modules/engine/landmarks/tools/landmark.mjs "$@"; }   # put this line first in every shell call
landmark names galata                        # what stands in the piece: named and large buildings with map id, position, size; "names galata cami" filters
landmark near 41.0085,28.98 --radius 80      # numbered picture of footprints, streets, lawns, trees + list: map id, kind, size, height, name
landmark fit w109862851                      # centre, the four possible headings, size, ground, rectangle: paste into district.json
landmark fit w400057271 w400057272           # several footprints as one building
python3 tools/ref/ref.py "Galata Kulesi" -n 6   # contact sheet of photographs, only for looking; shared: a few searches each
```

If `ref.py` answers "rate limit", do not wait for it: work from written sources and your own knowledge, and say so in your README.

- **Map ids** are OpenStreetMap ids: `w123` = way, `r123` = relation. A large building has an outline *and* parts (`near` shows both, parts often start above the ground: `height 56 from 40`). All of them have to go.
- **Heading** is the compass direction the front of your model (−Z) looks to: 0 = north, 90 = east, clockwise, in degrees. `fit` prints four candidates, one per side; which one is the front you know from the
  photograph: a mosque turns its back to Mecca (south-east), so its front looks to the north-west, about 300–330.
- **Positions of small things** (props, people, vehicles, beads): read them off the `near` picture. It is 900 × 900 pixels; the command prints the coordinates of two corners, between them count linearly.
  Then `landmark near <lat,lon> --district <id>` draws what you wrote on top: benches on the pavement, taxis at the kerb, nothing inside a house.
- **Heights** come from encyclopaedic sources, municipal pages and Wikipedia; the map has them rarely. `~` in the list means estimated.

**Whose is it?** `pieces.json` names the landmarks of every piece; what is on your list is yours, even if it stands on the border, what is on the list of a neighbour (`borders`) is not. The id of a landmark is unique in the whole city.
A piece with `"bounds": null` (bridges) has a `focus` and no neighbourhoods: it needs `style` and `life` all the same, copy them from a neighbour.

## 3. district.json

After every change: `landmark lint <id>`. It checks fields and words against the contract, neighbourhoods, map ids, ids of props, shops and people, places in the wrong part of the city, things inside houses. The types with all comments are in [`src/contracts/content.ts`](../src/contracts/content.ts). A complete example:

```json
{
  "id": "galata",
  "name": { "tr": "Galata", "en": "Galata" },
  "municipality": "Beyoğlu",
  "side": "europe",
  "neighbourhoods": ["Beyoğlu/Bereketzade Mahallesi", "Beyoğlu/Emekyemez Mahallesi", "Beyoğlu/Hacımimi Mahallesi", "Beyoğlu/Müeyyedzade Mahallesi", "Beyoğlu/Şahkulu Mahallesi"],
  "center": [41.0256, 28.9744],
  "about": { "tr": "Kulenin dibinde dar yokuşlar, müzik aletçileri, üst katlarda kahve içenler.", "en": "Steep lanes at the foot of the tower, instrument shops, coffee on the roofs." },
  "style": {
    "facades": { "levantine": 6, "apartment": 2 },
    "palette": ["#d9c7a3", "#b98b6a", "#9aa7a0", "#e6ddcc"],
    "roofs": { "flat": 5, "hipped": 3 },
    "floors": { "min": 3, "max": 7, "typical": 5 },
    "shopfronts": 0.8, "streets": "cobble", "wear": 0.45, "greenery": 0.15
  },
  "life": {
    "pedestrians": 1.6, "traffic": 0.5, "parkedCars": 0.6,
    "people": { "tourist": 3, "musician": 1 }, "vehicles": { "taxi": 2 },
    "animals": { "cats": 14, "dogs": 2, "gulls": 12, "pigeons": 15 }
  },
  "landmarks": [
    {
      "id": "galata-kulesi",
      "name": { "tr": "Galata Kulesi", "en": "Galata Tower" },
      "kind": "tower",
      "file": "landmarks/galata-kulesi",
      "at": [41.025634, 28.974214],
      "headingDeg": 180,
      "height": 62.6,
      "radius": 9.5,
      "clear": { "osm": ["w23236783"] },
      "terrain": [{ "shape": { "circle": [41.025634, 28.974214], "radius": 14 }, "y": "average", "blend": 6 }],
      "about": { "tr": "1348'den beri burada. Yangın gözcüleri yüzyıllarca bu tepeden şehri izledi.", "en": "Here since 1348. For centuries fire watchers kept an eye on the city from the top." }
    }
  ],
  "places": [
    { "id": "galata-meydani", "name": { "tr": "Galata Meydanı", "en": "Galata Square" }, "type": "square", "at": [41.02578, 28.9742] },
    { "id": "galata-kahvesi", "name": { "tr": "Yokuş Kahvesi", "en": "Slope Coffee House" }, "type": "cafe", "shop": "tea-house", "at": [41.025465, 28.974127], "headingDeg": 90 }
  ],
  "props": [{ "prop": "bench-iron", "at": [41.02587, 28.974259], "headingDeg": 180, "row": { "count": 3, "spacing": 3 } }],
  "people": [{ "archetype": "musician", "activity": "play-saz", "at": [41.02575, 28.97424], "headingDeg": 0, "hours": [16, 23], "chance": 0.8 }],
  "vehicles": [{ "vehicle": "taxi", "at": [41.025885, 28.973903], "headingDeg": 316, "chance": 0.6 }],
  "beads": [{ "at": [41.025615, 28.974091], "y": 1.2, "hint": { "tr": "Kulenin gölgesinde, saksının arkasında.", "en": "In the shade of the tower, behind a flower pot." } }],
  "buildings": { "w569936660": { "floors": 6, "facade": "levantine", "roof": "flat", "color": "#c8a27a" } }
}
```

| Field | Remember |
| --- | --- |
| `neighbourhoods` | copy them from `pieces.json`. Each belongs to **one** district; an empty list is fine for a piece without any (`ayasofya`, bridges) |
| `style.facades`, `roofs`, `people`, `vehicles` | weights, not percentages. Facades: `apartment estate levantine timber rowhouse yali ottoman office glass-tower informal industrial mall civic villa school mosque church` |
| `at` | latitude first, longitude second, 6 decimals (10 cm) |
| `height` | highest point of the model, finial and mast included |
| `radius` | from `at` to the farthest corner of the model. Both numbers decide from how far away it is seen |
| `y` | base height above the sea. Leave it out on flat ground: the model then stands on the lowest ground under its walls. **Set it** at the shore, on bridges (`0` = sea) and on terraces |
| `clear.osm` | exact, preferred. `circle` and `polygon` remove every building whose **middle** lies inside: good for buildings with dozens of parts. Default is `what: ["buildings"]`; add `trees`, `surfaces`, `roads`, `props` (fences, garden walls and hedges of the map) only if you replace them |
| `terrain` | levels the ground: a height in metres or `"average"`, blended over `blend` metres. For every large building on a slope |
| `ground` (beside `landmarks`) | what lies on the ground inside an outline: `change` turns one kind of `worlds/ground.json` into another (the map calls everything `yard` that it does not describe, and paves it: right between town houses, wrong on a campus), `pavers` lays streets, walks and paths with grey interlocking stones, `kerbs: "yellow-white"` paints every kerb and puts one where a street meets a lawn. Later entries win: a small outline after a large one |
| `trees` (beside `landmarks`) | rows of trees the map does not know: `kind` (`plane avenue-plane pine old-pine stone-pine cedar cypress linden judas olive palm`), `height` in metres, and `line` with `spacing` or `at`: a list of exact places |
| `floodlight` | colour of the floodlights at night, or `false`. Historic kinds are lit warm white by themselves |
| `about` | two sentences a guide in Istanbul would say. Turkish first, natural, not translated |
| `prop`, `vehicle`, `shop`, `interior` | ids: `src/kit/props/*/README.md`, `ls src/content/vehicles`, `ls src/content/shops`, `ls src/content/interiors`. What does not exist is skipped; `lint` names it |
| `archetype` | `ls src/content/characters`, or one of these ids, which are being made: `local-man local-woman elder-man elder-woman student child tourist office-worker worker shopkeeper waiter cook baker tea-seller simit-seller fisherman fishmonger musician police` |
| `activity` | what they do: `idle sit sit-tea sit-eat talk listen phone selfie fish sell sweep lean play-saz dance clap pray pet`; all: `src/kit/person/motion/clips/README.md` |
| `places` | `shop`, `food` and `cafe` need `shop`. `at` is the door, on the wall of the house, `headingDeg` looks out into the street |
| `row` | goes on to the right of the prop as seen from its own front: with `headingDeg` 180 to the west |
| how much | for one piece about 5–15 places, 20–80 props, 10–30 people, 5–15 vehicles, 3–5 beads. The streets fill themselves with lamps, people and traffic; write only what belongs to **this** place |
| names | real names of places and monuments are right; names of shops, hotels and firms are **invented** (`AGENTS.md` section 8) |

## 4. A landmark file

```ts
import type { LandmarkBuilder } from '@contracts';
import { alem, leadDome, minaret } from '@kit/ottoman/index.ts';

/** What it is, where the origin lies, which way −Z looks, and where the measurements come from. */
export default {
  build(b) {
    b.mat('limestone').box(18, 9, 18, { bevel: 0.05 });
    b.at(0, 9, 0, () => leadDome(b, { r: 8, rise: 6.5 }));
    b.at(11, 0, -8, () => minaret(b, { height: 32, balconies: 1 }));
    if (b.detail) b.mat('marble').repeat(5, [3, 0, 0], () => b.box(0.3, 2.4, 0.3, { x: -6, z: -9.2 }));   // only from near
    b.collideBox(18, 9, 18);                                       // what stops people and cars
    b.light([0, 3, -12], { color: '#ffd9a0', intensity: 150, range: 18, when: 'night' });
    b.anchor('sit.1', [4, 0.45, -11], 0).anchor('photo.1', [0, 0, -40], Math.PI);
  },
} satisfies LandmarkBuilder;
```

The language in one page: [`src/kit/model/README.md`](../src/kit/model/README.md). Frame: metres, +X right, +Y up, **−Z front**, foot at y = 0.

- **Origin** = the point `at`. Choose a natural one (middle of the dome, of the tower) and write it down. `fit` gives the middle of the footprint; if your origin is another point, move `at`.
- **Pure.** The builder runs in a worker: same input, same output, no DOM, no services, no state between calls. Randomness only from `b.random()`.
- **Three levels, one function.** `segments` drop by themselves; wrap small things in `if (b.detail)` and leave out more with `b.lod === 2`. Kits do it for you.
- **LOD 2 is the skyline.** People see it for kilometres: silhouette, roof colour, towers. Thin towers must stay separate bodies.
- **Collision** comes from `collideBox`, `collideCylinder` or, for stairs, ramps and walkable roofs, `b.solid(() => ...)`. Boxes are far cheaper. Leave gates and passages open, let people climb what they can climb in reality.
- **Anchors** `sit.N`, `lean.N`, `fishing.N`, `photo.N`, `queue.N`, `stage.N` become places the player and passers-by can use: a seat is the middle of the seating surface, all others stand on the ground; yaw 0 looks to −Z.
  `door.main` marks the entrance for interiors.
- **Letters:** `b.sign('KAPALIÇARŞI', 4, .7, …)` painted, `b.text(…)` raised.

**Behaviour** (optional): moving parts, things to press. It runs on the main thread while the landmark is at LOD 0.

```ts
build(b) { b.node('hand', [0, 21, -2.1], () => b.mat('iron-black').box(0.12, 1.6, 0.05)); /* ... */ },
live(ctx, site) {
  const hand = site.node('hand'), env = ctx.services.tryGet('environment');
  return { update: () => { if (hand && env) hand.rotation.z = -(env.timeOfDay % 12) / 12 * Math.PI * 2; }, dispose: () => {} };
},
```

Everything taken in `live` (interactions, sounds, effects) is given back in `dispose`. `site.toWorld([x, y, z])` turns model metres into world metres.

## 5. Which kit has what

Look here before you draw anything by hand; every README has one line per function, and `dev/samples/<kit>.ts` shows most of them in a picture. New kits arrive all the time: `ls src/kit`.

| You need | Kit |
| --- | --- |
| mosque, tomb, madrasa, fountain, bath, han, bazaar roof, minaret, aqueduct, clock tower | [`ottoman`](../src/kit/ottoman/README.md), whole mosques in [`ottoman/mosques`](../src/kit/ottoman/mosques/README.md) |
| timber house, waterside mansion, coloured row houses, Beyoğlu and Galata fronts, passage | [`houses`](../src/kit/houses/README.md) |
| skyscraper, hotel, hospital, mall, car park, television tower, crane | [`towers`](../src/kit/towers/README.md) |
| suspension bridge, stayed bridge, Galata Bridge, viaduct, stone bridge, footbridge, tunnel portal | [`bridges`](../src/kit/bridges/README.md): it builds round the road of the map |
| quay, jetty, ferry pier, marina, lighthouse, port crane | [`waterfront`](../src/kit/waterfront/README.md) |
| trees, hedges, flower beds | [`plants`](../src/kit/plants/README.md) |
| lamps, benches, signs, stops, kiosks, stalls, carts | [`props`](../src/kit/props/README.md): in `district.json` by id, or in a model with `drawProp(b, id, at)` |
| tram, train, funicular, cable car standing somewhere | [`rail`](../src/kit/rail/README.md); boats: [`boat`](../src/kit/boat/README.md); aircraft: [`aircraft`](../src/kit/aircraft/README.md) |
| wall, roof, stone, tile, metal, glass | [`materials`](../src/kit/materials/README.md) |

A part that other districts will need as well belongs into a kit: say so in your report, do not put it there yourself.

## 6. Look

```bash
landmark views <district>/<landmark>                          # form, on the CPU, in seconds: use it for every correction
landmark views <district>/<landmark> --lod 2 --angles front,eye-front-right
landmark plan  <district>/<landmark>                          # model from above on the map: red outlines go, black ones stay, violet = front
npm run -s shot -- model src/content/districts/<id>/landmarks/<file>.ts --views front-right,eye-front --night
npm run -s shot -- game --at 41.0070,28.9778 --heading 60 --height 1.7 --pitch 8 --draft      # in the city; without --draft at the end
npm run -s shot -- game --tour <scratch>/views.txt --draft -o <scratch>/city.png             # several places for the price of one
```

`views.txt` has one line per picture, `name at=lat,lon heading=60 pitch=8 height=1.7 time=22` (`time` is the hour: 22 is night; `--time 22` does the same for a single picture). Add `--only jobs,render,environment,lights,world,terrain,streets,buildings,water,models,landmarks --timeout 400` to load
only what a landmark needs: much faster, but without your props, people and vehicles. Warnings in the output about your models are yours to fix.

`shot` waits for one of a few browsers that everybody shares. The command comes back after four minutes at the latest: `NOT READY ... --wait shot-1234` means that the picture is still being made; run the printed line again. A picture needs a minute or two, so go there with a model whose form is right. Compare every picture with a photograph taken from the same side, in this order: proportion, silhouette, rhythm
of windows and arches, colour, dirt. From the street look at: does it stand on the ground on all sides? Is a grey box left inside? Is there a gap to the neighbour? At night: does it glow?

## 7. Budgets

| | LOD 0, up to 60–150 m | LOD 1, up to 200–900 m | LOD 2, horizon |
| --- | --- | --- | --- |
| Triangles, large monument | 30–120 K | ≤ 15 K | ≤ 1.5 K |
| Triangles, small thing (fountain, statue) | ≤ 15 K | ≤ 2 K | ≤ 200 |
| Draw calls | ≤ 12 | ≤ 4 | shared by the whole city |

Copies of one part belong into `b.instances` (or `Parts` of the Ottoman kit). At most 12 lights per landmark; the floodlit look comes by itself. Collision: at most 60 simple shapes and 5 K triangles of `solid`.
A builder should need less than half a second at LOD 0.

## 8. Common mistakes

| What you see | Reason |
| --- | --- |
| Building turned by 90° or 180° | wrong one of the four headings, or the model does not look to −Z. `landmark plan` shows it at once |
| Building stands somewhere in the sea | latitude and longitude swapped |
| Old map building sticks out of the model | parts not cleared: add their ids or a `circle` |
| The neighbour is missing | `circle` too large: only middles count, but a small tomb lies inside quickly. Use `osm` |
| One side floats, the other is buried | slope: `terrain` patch as large as the building plus 2 m, and the same height as `y` |
| Shore building sunk to its windows | the lowest ground under it is the sea bed: set `y` |
| Black or hollow faces | outline or profile in the wrong direction; `checkModel` reports it |
| Missing in the game, warning "the id is taken" | another district has a landmark with the same id |
| Missing in the game, no error | file not in `landmarks/`, or too small for its distance; F3 → *Landmarks* |
| `landmark district/id: LOD n failed` in the console | the builder threw; the message names the call. All other landmarks go on |
| Silhouette changes when you come closer | LOD 2 leaves out a tower or a dome that LOD 1 has |
| Everything brown | real plaster is lighter and less saturated than you think; look at the photograph again |

## 9. Done

- [ ] the landmarks named in `pieces.json` that people would miss are there, the most famous one first and best
- [ ] every `plan` picture shows model and footprint on top of each other, the arrow to the real front
- [ ] pictures at eye level, from 300 m and at night were looked at and compared with photographs
- [ ] `npx vitest run src/content/districts/<id>` is green: triangles, size, floating parts, `height` and `radius` like the model
- [ ] `npm run -s typecheck -- src/content/districts/<id>` and `npm run -s check -- src/content/districts/<id>` show no errors
- [ ] `landmark lint <id>` shows no errors and every note has a reason
- [ ] style, life, places and `about` texts are yours, not copied from the example; the Turkish was read aloud once
- [ ] READMEs with diagram, sources of measurements and known gaps; everything committed in small steps

Report: which landmarks exist, what was checked how, what is missing, which kit parts others could use.
