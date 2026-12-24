# sea-bus

The fast catamaran of the Marmara crossings, 36 m: two slim hulls with water jets, a glazed saloon with its rows of blue seats, wheelhouse, upper saloon and radar arch. Invented line and name.

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  B[body.ts<br/>hulls, saloon, upper, after deck] --> I
  K[kit/boat parts] --> B
  D --> F{{ferries module<br/>uses it by its id}}
```

- Passenger deck at 1.5 m, gates on both sides at z = 4: the values the `ferries` module lands its gangway on. Anchors `sit.N`, `seat.driver`, `exhaust`; node `radar` turns.
- Everything sits in the node `body`, so that the fixed panes are one draw call.
- Debugging: `npm run -s shot -- model src/content/vehicles/sea-bus/index.ts --views front-right,back-left --zoom 2`.
