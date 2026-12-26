# Open World Istanbul

An open-world Istanbul at **1:1 scale, built from real map data**, that runs in the browser.
three.js + WebGPU (WebGL2 where WebGPU is missing), TypeScript, Rapier physics.

### ▶ [Play it in the browser](https://fouad1233.github.io/Open-World-Istanbul/)

![Sultanahmet Square with people, police and six vehicles](docs/pictures/sultanahmet-square.jpg)

| | |
| --- | --- |
| ![İstiklal Avenue in the evening crowd](docs/pictures/istiklal.jpg) | ![Ortaköy at dusk with the lit bridge](docs/pictures/ortakoy-dusk.jpg) |
| ![Hagia Sophia behind the pool](docs/pictures/hagia-sophia.jpg) | ![Basilica Cistern](docs/pictures/basilica-cistern.jpg) |
| ![Fish boats at Eminönü](docs/pictures/eminonu.jpg) | ![Shops at night](docs/pictures/shops-at-night.jpg) |

Every picture is taken inside the game. Buildings, vehicles, clothes, sounds and music are written in code; map data and textures come from free sources (see the end).

> Under construction. The story is deliberately left for last: the mission engine is there from the start, the chapters come later.
> The game speaks Turkish by default and English on request.

## What is in it

- The whole city: 463,565 real buildings, all streets with traffic, terrain, Bosphorus and Golden Horn, islands, day and night, weather.
- Landmarks in their real shape at their real place, more every day.
- People who walk, talk, sell, fish and take pictures; cats, gulls, pigeons.
- Cars to drive or steal, motorbikes, boats, helicopters, planes, trams, metro, trains and ferries on their real lines.
- Shops to buy from, food to eat, benches to sit on, a home with a working kitchen, radio stations with their own music.
- 130 cheat codes, typed while playing, as in the good old days.

| Key | | Key | |
| --- | --- | --- | --- |
| `W A S D` | walk, drive | `F` | get in, get out |
| `Shift` | sprint | `E` | use, talk, sit, buy |
| `Space` | jump, handbrake | `M` | map |
| `V` | camera | `P` | photo |
| `R` `T` | radio in the car | `Esc` | menu, all keys, settings |

A gamepad works too. Best in a current Chrome or Edge on a computer with a graphics card.

### On a phone

![Driving on a phone, with wheel and pedals under the thumbs](docs/pictures/phone.jpg)

Open the link in Chrome, turn the phone sideways and tap *Yeni oyun*: the game fills the screen, and everything has a button under a thumb. Cheats are tapped in the list of the pause menu. The first start loads about 35 MB. It takes a strong phone (Galaxy S24, Snapdragon 8 Gen 2 or later); where the browser has no WebGPU for the graphics chip, as on Samsung's Exynos, the game draws with WebGL2 by itself. On an iPhone, *Share → Add to Home Screen* gives the full screen.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command | Purpose |
| --- | --- |
| `npm run build` | release build (`dist/`) |
| `npm test` | unit tests |
| `npm run typecheck` | type check |
| `npm run shot -- model <file>` | picture of one model |
| `npm run play` | plays the game with real keys, or with `--phone` with real fingers, and says what does not work |

The finished map is in the repository (`public/worlds/istanbul`); you need the map compiler only to change it: [`tools/geo`](tools/geo/README.md).

## The big picture

```mermaid
flowchart TB
  OSM[(OpenStreetMap + elevation data)] -->|"tools/geo: fetch, extract, terrain,<br/>surfaces, buildings, pack, validate"| TILES[(public/worlds/istanbul<br/>512 m tiles)]
  TILES --> ENGINE
  subgraph GAME[src]
    CONTRACTS[contracts<br/>types: the one shared language]
    CORE[core<br/>kernel, maths]
    KIT[kit<br/>modelling language, materials]
    ENGINE[modules/engine]
    PLAY[modules/gameplay]
    UI[modules/ui]
    CONTENT[content<br/>districts, vehicles, people, shops]
  end
  CORE --> ENGINE & PLAY & UI
  KIT --> CONTENT
  CONTENT --> ENGINE & PLAY
  CONTRACTS -.-> CORE & KIT & ENGINE & PLAY & UI & CONTENT
```

- **Pluggable:** add a folder and the feature appears, delete the folder and it is gone. Modules never import each other.
- **Fault isolation:** a module that fails is reported and switched off; the game goes on.

Working on the code? Start with [`AGENTS.md`](AGENTS.md).

## Data and licences

Map data © OpenStreetMap contributors (ODbL). Elevation: Copernicus DEM GLO-30. Details: [`docs/LICENSES.md`](docs/LICENSES.md).
