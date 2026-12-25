# imperial-caique

The sultan's rowing barge (saltanat kayığı), 31 m and 3 m wide: white hull with a red carved frieze and gilded scrolls, hawk on the prow, thirteen pairs of oars, velvet kiosk aft. Modelled after the barges of the Naval Museum in Beşiktaş in general shape; the ornament is our own.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  B[body.ts<br/>hull, frieze, prow, oars] --> I
  K[kiosk.ts] --> B
```

- Anchors `npc.rower.1` to `26` (facing aft), `seat.driver`, `sit.1` in the kiosk. No engine sound, no horn.
- The oars are fixed; no module rows them yet.
- Debugging: `npm run -s shot -- model src/content/vehicles/imperial-caique/index.ts --views front-right,right`.
