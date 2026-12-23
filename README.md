# Open World Istanbul

An open-world Istanbul at **1:1 scale, built from real map data**, that runs in the browser.
three.js + WebGPU (WebGL2 where WebGPU is missing), TypeScript, Rapier physics.

> Under construction. The story is deliberately left for last: the mission engine is there from the start, the chapters come later.
> The game speaks Turkish by default and English on request.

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
