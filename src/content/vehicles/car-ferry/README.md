# car-ferry

The double-ended car ferry of the Harem - Sirkeci crossing, 82 m: an open deck with four lanes, a ramp at both ends, a passenger deck over the lanes with a tea saloon and open ends, two wheelhouses and two funnels. Invented name.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  B[body.ts<br/>hull, car deck, ramps] --> I
  U[upper.ts<br/>passenger deck, bridges] --> B
  D --> F{{ferries module<br/>uses it by its id}}
```

- Car deck at 2.35 m, drivable. The ramps (nodes `ramp.front`, `ramp.back`) rest at 1.2 m, the height of a quay; their colliders are fixed, so no module can raise them without new bodies.
- Anchors `sit.N`, `seat.driver`, `seat.driver.back`, `counter.tea`, `npc.teaman`.
- Six draw calls: body, panes, signs, two ramps, radar.
- Debugging: `npm run -s shot -- model src/content/vehicles/car-ferry/index.ts --views front-right,right --zoom 2`.
