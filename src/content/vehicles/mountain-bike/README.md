# mountain-bike — the hardtail

"Doruk Yayla 29" (invented): knobbly 29 inch tyres, suspension fork with polished stanchions, flat wide bar,
disc rotors, seven cogs with a derailleur, turning cranks and a bottle.

```mermaid
flowchart LR
  W[wheel.ts: wheel29] --> F[front: fork, bar, brake hoses] & D
  T[frame + saddle + bottle] & C[drive: crank, cassette, chain] --> D[bikeDef] --> V[VehicleDef]
  F --> D
```

| File | Job |
| --- | --- |
| `index.ts` | frame, fork, drive train, definition |
| `wheel.ts` | knobbly spoked wheel with rotor |
