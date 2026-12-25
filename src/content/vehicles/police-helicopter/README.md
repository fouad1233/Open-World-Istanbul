# police-helicopter

Police helicopter. The airframe is `policeHelicopter()` of [`kit/aircraft`](../../../kit/aircraft/README.md); this folder adds the belly lettering, the loudspeakers and the rope-down bars.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/aircraft: policeHelicopter()"] --> I
  E["extras: lettering, loudspeakers, bars"] --> I
  D --> F[gameplay/aircraft flies it]
```

Nodes: `rotor.main`, `rotor.tail`, `*.blur`, `searchlight`, `camera`, doors. Siren = the lamps under the belly.

The far level (LOD 2) is a small silhouette of its own in `index.ts`: the kit machine is several times over the far budget there.
