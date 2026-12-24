# aerobatic

Yelkovan Takla 330: single-seat aerobatic monoplane, 6.9 m long, 7.5 m wide, sunburst on the wings, checkers below so that the judges
see which side is up. Parts from [`kit/aircraft`](../../../kit/aircraft/README.md), lines of its own.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts<br/>liveries, physics, colliders] --> D[VehicleDef]
  M["model.ts: body, canopy, wings, rays"] --> I
  K["kit/aircraft: fuselage, wing, canopy, TailStance"] --> M
  D --> F[gameplay/aircraft flies it]
  D --> N["nodes: prop, prop.blur, aileron.*, elevator.*, rudder, stick, wheel.main.l/r, wheel.tail"]
```

- The rays are laid on the fixed part of the wing; on the ailerons, which move, bands of the same width carry them on.
- Liveries: `gunes` (default, white), `gece` (dark). Rays take the primary paint.
- 760 kg, 5.2 kN of pull at rest, rolls 380 degrees per second.
