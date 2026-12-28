# traffic — Istanbul on wheels

Ambient traffic on the real road graph, what happens after a crash, boats on open water, and the service `drivers` ([contract](../../../contracts/ext/drivers.ts)) for everybody who needs somebody at the wheel. Waves for a taxi: event `traffic:hailed` ([contract](../../../contracts/ext/traffic.ts)).

```mermaid
flowchart TB
  R[(roads, signals)] --> N["net/<br/>lanes, curves, conflicts"]
  N --> S["sim/<br/>pure: who drives how"]
  D["fleet/demand, mix, spawner<br/>hour, road class, district"] --> F["fleet/fleet.ts<br/>agent = vehicle + driver"]
  S <--> F
  L["fleet/lookout.ts<br/>people, wrecks, zebras"] --> S
  F -->|place, once per frame| V[(vehicles: kinematic)]
  V -->|hit: becomes dynamic| A["fleet/aftermath.ts<br/>shock, shouting, revenge, back to the lane"]
  A --> P["pilot/<br/>pedals and wheel"]
  X[taxi, police, races, missions] -->|drivers.drive| H[pilot/drivers.ts] --> S & P & K[pilot/skipper.ts: boats]
  W[fleet/sea.ts] --> K
```

Two ways to move: undisturbed cars are led along the lanes (cheap, never leave the road), disturbed or hunting ones drive with real physics.

| Folder, file | Job |
| --- | --- |
| [`net/`](net/README.md) | The road graph as a driver sees it |
| [`sim/`](sim/README.md) | Car-following, lanes, junctions, swerving. No three.js, no services |
| [`fleet/`](fleet/README.md) | Vehicles, people, the player |
| [`pilot/`](pilot/README.md) | Physics driving, boats, the `drivers` service |
| `index.ts` | Wiring: what the player sees, events, F3 panel |
| `bench.ts` | The real map in Node with a player who stands still |
| `yard.ts` | The same roads with real vehicles and physics on a flat yard, for `*.game.test.ts` |
| `traffic.city.test.ts` | Taksim, Levent, Kadıköy: flow, contacts, red lights. `TRAFFIC_HOUR=1` = one hour each |
| `flow.city.test.ts` | Twelve places by day and by night, with parked cars: who stands and why (`TRAFFIC_LONG=1` = ten minutes each) |
| `ground.city.test.ts` | Twelve steep or many-storeyed places: lanes against the drawn ground, and how well four wheels stand there |
| `traffic.game.test.ts` | Real vehicles and physics: blocked road, ramming, a taxi ride, a chase |

## Measured (evening rush, one simulated hour each, 60 vehicles)

See the table in [`sim/README.md`](sim/README.md). Simulation 0.1 ms per frame, with 52 real vehicles 0.3–0.8 ms on the busy shared machine.

## Good to know

- `drivers.drive(vehicle, { to, style: 'normal' })` takes over a car of the ambient traffic just as well as a parked one. `calm`, `normal`, `hurried` keep to the lanes; `race`, `chase`, `flee`, `path` and `follow` always use physics.
- A driver is a figure without a brain (`fleet/motorist.ts`, tag `driver`). Pulled out, it becomes a real `npcs` person that attacks or flees.
- Density: setting `trafficDensity` × `life.traffic` of the district × `fleet/demand.ts`; never more than 86 % of `quality.maxVehicles`.

- Traffic never burns from its own bumps, and a led car stays led while there is no ground under it in physics (`vehicles/system.ts`).

**Debugging:** F3 → *Traffic*. Cars that stand for no reason: run `traffic.city.test.ts --silent=false`, it lists what they wait for (`way` = junction, `leader`, `obstacle`, `end` = the map has no way out).
