# superbike — the fully faired sport bike

"Yamura R1" (invented): 120/70-17 and 190/55-17, 1405 mm wheelbase, pointed cowl with two LED slits and a ram air intake,
layered flanks, bubble screen, aluminium spar frame, climbing tail and a short silencer on the right.

```mermaid
flowchart LR
  F[FRAME] --> W[front fork and wheels]
  L[FLANK outline] --> C[fairing + screen]
  F --> S[chassis] & T[tank, seats, tail]
  W & C & S & T --> D[bikeDef] --> V[VehicleDef]
```

Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
