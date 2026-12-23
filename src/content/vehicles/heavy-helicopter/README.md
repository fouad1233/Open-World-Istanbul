# heavy-helicopter

Twin-rotor transport, on `tandemHelicopter()` of the aircraft kit, fitted for forest fires. Livery `cargo` changes colour and word.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/aircraft: tandemHelicopter()"] --> I
  E["extras: belly tank, snorkel hose, lamp"] --> I
  D --> F[gameplay/aircraft flies it]
```

Nodes: `rotor.main.1`, `rotor.main.2`, wheels, `searchlight`. Anchor `hook` for loads.

The far level (LOD 2) is a small silhouette of its own in `index.ts`: the kit machine is several times over the far budget there.
