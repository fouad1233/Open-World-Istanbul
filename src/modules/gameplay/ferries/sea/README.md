# sea — ships as numbers

```mermaid
flowchart LR
  R[(routes.json)] --> C["course.ts<br/>speed and heading at every metre"] --> V["voyage.ts<br/>one ship"] --> L["line.ts<br/>timetable, free berths"] --> H["harbour.ts<br/>everything afloat"]
  T["traffic.ts<br/>who gives way?"] -- ease, swerve --> V
```

- Near a berth the heading turns to the quay while the ship moves sideways; the last 16 m at 0.8 m/s.
- `ease` 1 = full speed of the course; `swerve` = metres to the right of it.
- A ship leaves its pier only when nobody comes within 105 s; an arriving one waits outside while its berth is taken.
- Everything passes the strait at the same 10 knots, so nobody overtakes there.
