# Open World Istanbul

The real Istanbul at 1:1 scale, as an open world to walk, drive, sail and fly through in the browser.

### [▶ Play it in the browser](https://fouad1233.github.io/Open-World-Istanbul/)

[Türkçe](README.tr.md)

![Galata Bridge in the evening: anglers at the railing, people on the pavement, Süleymaniye Mosque above the Golden Horn](docs/pictures/golden-horn.jpg)

Every picture on this page is taken in the game. Buildings, vehicles and animals are modelled in code; the map, the bodies of the people, the textures and some recordings come from free sources (see the end).

| | |
| --- | --- |
| ![Ortaköy Mosque and the Bosphorus Bridge, mirrored in the sea](docs/pictures/ortakoy.jpg) | ![People on the steps of Salacak at sunset, the Maiden's Tower in the sea behind them](docs/pictures/maidens-tower.jpg) |
| Ortaköy, seen from the sea | The Maiden's Tower at sunset |
| ![A helicopter above the old city: Sultanahmet Mosque, Hagia Sophia, Topkapı Palace, the towers of Levent on the horizon](docs/pictures/helicopter.jpg) | ![A speedboat on the Bosphorus, the bridge ahead](docs/pictures/speedboat.jpg) |
| By helicopter over the old city | At the wheel of a boat on the Bosphorus |
| ![Galata Tower from the air, Galata Bridge and the old city across the Golden Horn](docs/pictures/galata-from-the-air.jpg) | ![The lit Bosphorus Bridge at night, its colours in the water](docs/pictures/bridge-at-night.jpg) |
| Galata Tower and the Golden Horn | The bridge at half past nine in the evening |
| ![At the wheel of a yellow taxi in Karaköy: a tram on the left, open shops on the right, speed and map on the screen](docs/pictures/karakoy-taxi.jpg) | ![The map of the game with ferry lines, landmarks, shops and jobs](docs/pictures/map.jpg) |
| Driving a taxi through Karaköy | The map: 1:1, like the city |
| ![The campus of Gebze Technical University between trees, the Gulf of İzmit behind it](docs/pictures/gebze-campus.jpg) | ![The D-100 road in Pendik with taxis, minibuses and coaches](docs/pictures/d100-pendik.jpg) |
| The campus of Gebze Technical University | The D-100 in Pendik |
| ![A road and a blue cycle lane dive under the railway between walls of stacked logs, a board with the name of the university above](docs/pictures/gebze-underpass.jpg) | ![The white front of Computer Engineering with its terracotta box over a square of dark and light slabs](docs/pictures/gebze-computer-engineering.jpg) |
| The underpass of the campus, measured from a walk with a phone | Computer Engineering: one can walk in |

## What you can do

- **Go anywhere.** 584,659 buildings and 21,580 km of streets from the real map: both sides of the Bosphorus, the islands, and east as far as Gebze. 423 landmarks have their real shape.
- **Take any vehicle.** 123 kinds: cars to drive or steal, dolmuş and buses, motorbikes, boats and ferries, helicopters and planes. Trams, metro and trains run on 16 real lines.
- **Live in it.** 43 kinds of shops, food, benches, cats that want to be stroked, a flat with a working kitchen, 23 pastimes from fishing to backgammon.
- **Work.** Taxi, dolmuş, courier, tow truck, ambulance, wedding convoy; races on the road, on the water and in the air.
- **Get into trouble.** The police have five stars, road blocks and a helicopter, and can be shaken off.
- **Turn on the radio.** 12 stations with their own music, presenters and news.
- **Cheat.** 154 codes, typed while playing: `PARABABASI` is money, `UCANARABA` makes cars fly, `KEDIISTILASI` fills the street with cats.

Day and night, rain, fog, snow and the *lodos* storm come and go by themselves. The game speaks Turkish and, on request, English.

## How the picture is made

three.js draws everything live with WebGPU, or with WebGL2 where the browser has no WebGPU. The same view without and with the techniques below:

![Ortaköy from the sea, without and with the techniques of the list](docs/pictures/without-with.jpg)

| Technique | What it does here |
| --- | --- |
| Procedural noise | keeps walls, grass, asphalt and waves from repeating |
| Normal and roughness maps | give stone, plaster and paving their relief and their gloss |
| Ambient occlusion | darkens corners, eaves and the ground under a car |
| HDR sky light | the sky of this minute lights the city, in the shade too |
| Soft shadows | sharp at the foot of a thing, soft far from it |
| Planar reflections | the city is drawn a second time, upside down, for the sea and for wet streets |
| Light through leaves and skin | leaves glow against the sun, skin turns warm where its shadow begins |
| Particles | rain, snow, spray, smoke, dust, sparks |
| Light shafts | sun between the trees, street lamps in the mist |
| Motion blur | from 50 km/h on; your own vehicle stays sharp |
| Colour mood | the colours follow the height of the sun, the clock and the weather |

## Keys

| Key | | Key | |
| --- | --- | --- | --- |
| `W` `A` `S` `D` | walk, drive | `E` | use, talk, sit, buy, stroke |
| `Shift` | run | `F` | get in, get out |
| `Space` | jump, handbrake | `M` | map |
| Mouse | look; left hits, right aims | `Tab` | phone |
| `V` | camera | `I` | bag |
| `R` `T` | radio | `P` | photo |
| `H` `L` | horn, lights | `Esc` | menu, all keys, settings |

A gamepad works too. In boats, helicopters and planes the game shows the keys. Best in a current Chrome or Edge on a computer with a graphics card. The first start loads about 50 MB.

## On a phone

Open the link in Chrome, turn the phone sideways and tap *Yeni oyun*. Everything has a button under a thumb; cheats are tapped in the list of the pause menu. It takes a strong phone of the last few years. On an iPhone, *Share → Add to Home Screen* gives the full screen.

## Run it yourself

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command | Purpose |
| --- | --- |
| `npm run build` | release build in `dist/` |
| `npm test` | unit tests |
| `npm run typecheck` | type check |
| `npm run check` | rules of the architecture |
| `npm run report` | runs the checks that are due for a branch and writes the report of its pull request |
| `npm run atlas -- help` | finds districts, buildings, roads, modules, services |
| `npm run shot -- model <file.ts>` | picture of one model |
| `npm run shot -- game --at 41.0201,28.9731` | picture of a place in the game |
| `npm run play` | plays the game with real keys, or with `--phone` with real fingers, and says what does not work |

Node 22.13 or later. The finished map is in the repository (`public/worlds/istanbul`); the map compiler is only needed to change it: [`tools/geo`](tools/geo/README.md).

The same game also exists as a program for Windows and Mac: [`desktop`](desktop/README.md). A second one has no browser inside; it is a trial, for Macs with an Apple chip and for phones with Android 10 or newer: [`native`](native/README.md). The files are on the page [Releases](https://github.com/fouad1233/Open-World-Istanbul/releases).

## The big picture

```mermaid
flowchart TB
  OSM[(OpenStreetMap + elevation data)] -->|"tools/geo: fetch, extract, terrain,<br/>surfaces, buildings, pack, validate"| TILES[(public/worlds/istanbul<br/>512 m tiles, far city, road graph)]
  TILES --> ENGINE
  subgraph GAME[src]
    CONTRACTS[contracts<br/>types: the one shared language]
    CORE[core<br/>kernel, maths]
    KIT[kit<br/>modelling language, materials]
    ENGINE[modules/engine<br/>world, render, water, physics, audio]
    PLAY[modules/gameplay<br/>player, traffic, people, police, shops]
    UI[modules/ui<br/>map, phone, menus]
    CONTENT[content<br/>districts, vehicles, people, shops,<br/>radio, missions, cheats]
  end
  CORE --> ENGINE & PLAY & UI
  KIT --> CONTENT
  CONTENT --> ENGINE & PLAY
  CONTRACTS -.-> CORE & KIT & ENGINE & PLAY & UI & CONTENT
```

- **Pluggable:** add a folder and the feature appears, delete the folder and it is gone. Modules never import each other.
- **Fault isolation:** a module that fails is reported and switched off; the game goes on.

## Help to build it

Film a place with your phone and open an issue: somebody, or somebody's agent, builds it. Or build it yourself. How, with which checks and in which form: [`CONTRIBUTING.md`](CONTRIBUTING.md).
The rules of the code are in [`AGENTS.md`](AGENTS.md), the plan in [`docs/PLAN.md`](docs/PLAN.md).

## Status

Version 0.11, playable and under construction. 67 of 109 districts have been worked on street by street, the others stand as the map gives them. The story is left for last on purpose: the mission engine is there, the chapters come later.

## Data and licences

Map data © OpenStreetMap contributors (ODbL). Elevation: Copernicus DEM GLO-30. Every other source with its licence: [`docs/LICENSES.md`](docs/LICENSES.md).
