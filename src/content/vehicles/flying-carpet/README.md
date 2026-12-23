# flying-carpet

The cheat vehicle of the town: a kilim that flies like a helicopter. Liveries `red` (default), `blue`, `green`.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  M["model.ts: ripple(), knot()"] --> I
  M --> T[model.test.ts]
  D --> F[gameplay/aircraft flies it]
```

The ripple is modelled into the cloth and does not move: no controller animates cloth. Sparks (`rotor.main.blur`) circle below in flight.
