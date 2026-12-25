# ufo

Flying saucer for those who have stopped pretending.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  M[model.ts: hull, legs, cockpit, lamps] --> I
  D --> F[gameplay/aircraft flies it]
```

The lamp ring is the node `rotor.main`; the green beam is `rotor.main.blur` and shows while it "spins".
