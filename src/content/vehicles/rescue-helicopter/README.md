# rescue-helicopter

Yellow-red rescue helicopter with winch, on `rescueHelicopter()` of the aircraft kit. Livery `sea` is the red one of the kit.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/aircraft: rescueHelicopter()"] --> I
  E["extras: cable and strop, floats, 112"] --> I
  D --> F[gameplay/aircraft flies it]
```

Nodes: `rotor.main`, `rotor.tail`, `*.blur`, `searchlight`, `camera`, doors. Anchor `hoist`. The winch is static: nothing lowers the strop.

The far level (LOD 2) is a small silhouette of its own in `index.ts`: the kit machine is several times over the far budget there.
