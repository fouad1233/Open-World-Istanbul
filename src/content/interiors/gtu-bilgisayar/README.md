# gtu-bilgisayar: ground floor of Computer Engineering

The department at Gebze as somebody who studies there walks through it: glazed porch, hall with lifts, open stairs and reception, northern corridor along the courtyard, lobby at its end, one lecture room.
Everything else ends at closed doors.

```mermaid
flowchart LR
  I[index.ts<br/>walls, what stands where, lamps, people, small talk] --> S[shell.ts<br/>floors, ceilings, glass, lifts and stairs, courtyard, square outside]
  I --> P[parts.ts<br/>lift, flight, screen, doors, desks, chairs, bins]
  I -->|sell| K[kit/rooms]
  L[districts/gebze-gtu<br/>landmark bilgisayar-muhendisligi] -->|interiorDoor| I
  D[district.json: gtu-bilgisayar-girisi] -->|place with interior| I
```

| | |
| --- | --- |
| Frame | that of the landmark: x to the south, z inwards (west), front glass at z = -19.7, floor at y = 0; `view.headingDeg` 104.9 keeps the sun where it is |
| Measurements | front, courtyard and flanks from OpenStreetMap; inside counted in floor tiles of 45 cm on a film of December 2026 (camera 1.25 m high) |
| Doors | the glass doors of the porch lead out (`leave`). The wooden `fixture.door` that every room needs lies below the floor, out of sight |
| Light | lamps sit right under the ceiling, because every light carries a halo; the ceiling glows faintly instead of light that bounces |
| Copies | chairs, desks and stools are instances; about 40 000 triangles in all |

Pictures: `?interior=gtu-bilgisayar&room=x,y,z,yaw,pitch`: hall `-1.9,1.25,-13.6,88,-15.5`, stairs `-6.4,1.25,-15,216,-13`, corridor `-8.3,1.25,-6.6,177,-18.7`, lobby `-8,1.25,13.1,93,-15`, lecture room `-13.2,1.25,12.6,142,-13`.

Not as in reality: the back corridor with the second stairs and the lockers, the southern corridor and the study places behind it are left out; the width of the bay before the courtyard and the place of the northern lift are estimates.
