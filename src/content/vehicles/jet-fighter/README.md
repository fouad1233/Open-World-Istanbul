# jet-fighter

Hezarfen Bora Delta: single-seat delta with canards and one engine with afterburner, 15.5 m long with its probe, 8.6 m wide. Invented; no real
type, no real air force, no weapons. Parts from [`kit/aircraft`](../../../kit/aircraft/README.md), lines of its own.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts<br/>liveries, physics, colliders] --> D[VehicleDef]
  M["model.ts: body, intakes, delta, canards, engine, cockpit"] --> I
  K["kit/aircraft: fuselage, wing, canopy, jetNozzle, foldingGear"] --> M
  D --> F[gameplay/aircraft flies it]
  D --> N["nodes: prop (turbine), prop.blur (short flame), nozzle.flame (afterburner), canopy, elevator.* (canards), flap.*, aileron.*, rudder, gear.*, wheel.*"]
```

- **Flames.** `gameplay/aircraft` shows `prop.blur` while an engine runs, so the short flame carries that name. `nozzle.flame` is the long one of the
  afterburner, 50 times too small like every hidden part of the kit, for whoever scales it by the power.
- The canards are the elevators. Their nodes look backwards, because in front of the wing a trailing edge has to move the other way.
- Liveries: `poyraz` (default, two greys), `gosteri` (white). Fin and wing tips take the primary paint.
- 9.2 t, 98 kN, stall 215 km/h, top 1450 km/h.
