# gulet

The two-masted wooden motor sailer of the Blue Cruise, 24 m: `gulet()` of `kit/boat` with a tender on stern davits, fenders, boarding ladder and lanterns. Invented name.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/boat: gulet(), sandal()"] --> B[body.ts] --> I
```

- `merged()` turns the instances and the fixed nodes of the kit into plain geometry; only `wheel` and `propeller` stay nodes.
- Debugging: `npm run -s shot -- model src/content/vehicles/gulet/index.ts --views front-right,right`.
