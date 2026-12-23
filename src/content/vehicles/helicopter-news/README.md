# helicopter-news

Six-seat news helicopter, the reference helicopter. Drawn by [`kit/aircraft`](../../../kit/aircraft/README.md).

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts] --> D[VehicleDef]
  K["kit/aircraft: newsHelicopter()"] --> I
  D --> F[gameplay/aircraft flies it]
  D --> N["nodes: rotor.main, rotor.tail, *.blur, camera, door.l/r, door.rear.l/r, stick.1/2, collective"]
```

- Liveries: news (default), `charter` (straight bands, no camera). The wave = primary paint.
- Anchor `camera` = lens under the nose, for live pictures. It stands on skids, so `wheels` is empty.
