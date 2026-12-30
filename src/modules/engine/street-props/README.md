# street-props — what stands on the pavement

Furnishes every near tile: lamps in rows, traffic lights with the real state, stops, street names, bins, benches, cafe tables, stalls, bollards, anglers' gear.
Outside the near tiles all 440,000 street lamps of the city are points of light.

```mermaid
flowchart LR
  R[("service roads<br/>RoadGraphService.data")] --> C["jobs/city.ts<br/>roads and lamps by tile"]
  subgraph worker
    C --> P["jobs/tile.ts → plan/<br/>what stands where"]
    M[TileData, district style,<br/>props of district files] --> P
    S["jobs/shapes.ts → shapes/<br/>kit props at 3 levels"]
  end
  P --> F["live/prop-field.ts<br/>one instanced mesh per kind and level<br/>for all tiles together"]
  S --> F
  P --> N[live/name-signs.ts<br/>names that differ from copy to copy]
  P --> U["live/furnish.ts"] --> L[(lights)] & SP[(spots)]
  G[(roads, signals)] --> U -->|state of the lights| F
  F --> K[live/knock-over.ts<br/>colliders near the player,<br/>flying and bending] --> PH[(physics)]
  C --> CL[live/city-lights.ts<br/>points to the horizon, pools of light<br/>on the streets, two draw calls]
```

| Folder | Content |
| --- | --- |
| [`plan/`](plan/README.md) | rules and geometry of the placement, pure, runs in Node. **Change the look of the streets in `plan/rules.ts`** |
| [`shapes/`](shapes/README.md) | from a kind (`bench-iron`, `@name-wall:street:12`) to meshes, colliders, lights, spots |
| [`live/`](live/README.md) | what happens on the main thread |
| [`jobs/`](jobs/README.md) | the three worker jobs |

## Good to know

- **Draw calls** depend on the number of different kinds in sight, not on the number of props or tiles.
- **Traffic lights** are three kinds, one per colour; a change of state moves the copy to another mesh. The posts come from `signals`; without that service the planner puts one at every approach of a junction with lights and a clock changes them.
- **Knocking over:** a prop with `breaksAt` is set free a moment *before* a fast car touches it, otherwise the fixed collider would have stopped the car. Slim posts higher than 2.2 m bend at the foot, everything else flies. It all comes back when the player is 120 m away.
- **District files** (`props` in `district.json`) are drawn first and exactly where they say; the rules make room for them.
- **Clear zones** with both `roads` and `props` in `what` stay free of furniture: there a landmark lays the street itself and brings its own lamps. `props` alone takes away only the fences of the map; an airport with
  864 lamps in its zone says so.
- Air conditioners, dishes and roof clutter belong to `buildings`, awnings and goods in front of shops to `shopfronts`.
- **Light at night:** near the player the `lights` service lights the street. Its few dozen real lamps end after some 60 m; from there on `city-lights.ts` fades in a disc of light under every lamp of the road network (to 1.2 km) and a point of light (to 14 km).
- Lamps are drawn up to 420 m; that is inside the near ring of the presets `high` and `ultra`. The mid ring gets only their light.

**Debugging:** F3 → *Street props*. `plan/real-tiles.ts` plans real tiles in Node. `npm run -s shot -- game --at 41.0310,28.9480 --only render,environment,world,terrain,streets,buildings,street-props`.
