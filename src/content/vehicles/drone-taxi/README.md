# drone-taxi

Two-seat electric air taxi with eight rotors on four arms. Livery `taxi` = yellow.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  M[model.ts: cabin, arms, rotors, skids] --> I
  D --> F[gameplay/aircraft flies it]
```

Nodes: `rotor.main.1..4` (each an upper and a lower rotor), `rotor.main.1.blur` (all eight veils), `door.l/r`.
