# pickup-4x4 — Toyama Bozkır

A double-cab four-wheel-drive pickup (5.32 x 1.87 x 1.85 m, invented make): framed grille, black wheel arches, side steps,
a sports bar with lamps, rails on the bed and the model name across the tailgate.

```mermaid
flowchart LR
  J[vehicle.json] --> D[carDef]
  V["pickupShape, cabEnd 0.4"] --> S["spec (rear: bed)"] --> D
  S --> SB[sportsBar] & ST[steps] & T[tail]
  D --> R[VehicleDef]
```

- The bed is the kit's: it is open, and its floor and wheel boxes come from `panels.rear = 'bed'`. The tailgate does not open.
