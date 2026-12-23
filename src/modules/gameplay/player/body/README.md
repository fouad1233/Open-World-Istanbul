# player/body — movement

```mermaid
flowchart LR
  wish[wish: direction, speed] --> walker[Walker.step<br/>accelerate, slide along walls,<br/>step up, stay on the ground]
  walker --> probe[Probe<br/>shape casts into Rapier]
  walker -- after physics --> follow[Walker.follow<br/>moves and turns with the deck]
  walker --> ledge[findLedge → Climb]
  walker -. velocity, drift .-> swimmer[Swimmer] & glider[Glider]
```

An own controller instead of Rapier's: that one loses speed on stairs, trembles on moving decks and cannot tell a slope from an edge.

| File | Job |
| --- | --- |
| `walker.ts` | Capsule on foot: ground, slopes, stairs, jumps, carriers |
| `probe.ts` | Casts and overlaps with reused objects; `accept` decides what is solid |
| `ledge.ts` | Finds an edge with room to stand on top, and moves the body over it |
| `swimmer.ts` | Floats on the waves, dives, rises |
| `glider.ts` | Square parachute with bank, dive and brake |
| `testing.ts` | Rapier world with stairs, ramps, platforms for the tests |

`velocity` is relative to the carrier, `carried` is what the deck adds. `loose` = thrown: no control until the body rests.

Trap: `position` is always the soles. `shape` (what bumps) begins only at step height, so kerbs never touch it; `foot` is the ball that looks for the ground below.

Debugging: every rule has a test on synthetic geometry in `walker.test.ts`; build the place that fails with `TestWorld` first.
