# old-fighter

Hezarfen Yıldız 46: fighter of the 1940s in bare metal, today a guest of air shows. 10 m long, 11.3 m wide, sits on its tail wheel.
Parts from [`kit/aircraft`](../../../kit/aircraft/README.md), lines of its own; no real type, no real air force.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts<br/>liveries, physics, colliders] --> D[VehicleDef]
  M["model.ts: body, scoop, canopy, wings, stubs, cockpit"] --> I
  K["kit/aircraft: fuselage, wing, canopy, foldingGear, TailStance"] --> M
  D --> F[gameplay/aircraft flies it]
  D --> N["nodes: prop, prop.blur, gear.left/right, wheel.left/right, wheel.tail, flap.*, aileron.*, elevator.*, rudder, stick"]
```

- Everything is drawn level; `TailStance` tilts it onto the wheels (thrust line up, tail down), and with it the seat and the wheels.
- Liveries: `gumus` (default, bare metal), `yesil` (olive). Spinner, bands and rudder stripes take the primary paint.
- 3.9 t, 19.5 kN of pull at rest, stall 158 km/h, top 690 km/h. The tail wheel stays out.
