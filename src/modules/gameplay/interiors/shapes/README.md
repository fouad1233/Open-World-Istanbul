# shapes

What fixtures look like, and the shell of a room.

```mermaid
flowchart LR
  A[anchor fixture.cooker] --> I[index.ts parseFixture, SHAPES] --> S[kitchen, bath, lamps, living] --> N["nodes cooker/door, cooker/flame..."]
  P[RoomPlan] --> H[shell.ts<br/>floors, walls, windows, curtains]
  K[Dish] --> F[dishes.ts drawDish]
```

Moving parts are nodes `<fixture id>/<part>`; the devices look for them by that name. `shell.ts` draws casings, sills, nets and curtains itself so that all panes get the glass with rain on it.
