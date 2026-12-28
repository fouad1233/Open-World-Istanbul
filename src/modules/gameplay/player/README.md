# player — the person you play

```mermaid
flowchart TD
  input[(input)] --> intent[Intent<br/>keys and stick → wish in the world]
  camera[(camera.yaw)] --> intent
  intent --> player{{Player<br/>mode: foot, swim, parachute,<br/>vehicle, activity, dead}}
  player --> body[body/<br/>Walker, Climb, Swimmer, WayOut, Glider]
  body --> physics[(physics)]
  player --> ashore[Ashore<br/>where is the sea, where the way out] --> body
  player --> rider[Rider<br/>which car, which door] --> boarding[Boarding<br/>walk, steal, get in] --> vehicles[(vehicles)]
  rider --> crossing[Crossing<br/>through the door of a tram, train, ferry] --> transit[(transit.passage)]
  rider --> driving[Driving<br/>axes → controls]
  player --> vitals[Vitals<br/>health, armour, breath, stamina, hunger]
  vitals -- 0 --> hospital[nearestHospital] --> world[(world.prepare)]
  body --> presence[look/Presence<br/>smooth picture, clips, footsteps] --> character[(characters<br/>or the stand-in Figure)]
  player -. player:* events .-> others((HUD, audio, wanted level, camera))
```

`fixedUpdate` moves, `postFixedUpdate` rides along with decks, `update` draws between two fixed steps. The keys are read in the first hook of a frame, so a press moves the body in the same picture.

| File | Job |
| --- | --- |
| `player.ts` | The service: modes, jumping, water, parachute, harm, death, teleport, activities |
| `ashore.ts` | Where the sea is for a body, the search for a way out of it, the hint that tells the player |
| `rider.ts` | From the pavement to the seat and back; `boarding.ts` the way to the door, `driving.ts` the controls; `crossing.ts` on and off what runs by a timetable |
| `intent.ts` | What the player wants: direction, sprint, crouch (tap = switch, long press = hold), remembered jump |
| `vitals.ts` | All numbers of the body; no engine |
| `gait.ts` | Which clip at which rate, length of a step |
| `hospitals.ts` | Where one wakes up; a free place on the street |
| `body/` | Movement on Rapier: [README](body/README.md) |
| `look/` | Picture, parachute, stand-in doll: [README](look/README.md) |
| `stage.ts` | The whole player in an empty test world, only for tests |
| `coast.ts` | The same player on the real map with everything solid: terrain, streets, landmarks. Only for tests |

## Numbers

| | |
| --- | --- |
| Stroll (walk key), run, sprint | 1.5, 4.1, 7 m/s; sprint lasts 24 s, rests in 9 s |
| Jump | 0.6 to 0.7 m high, 4 m far at a sprint |
| Kerbs and stairs | up to 0.42 m without a jump |
| Climbing | 1.55 m from the ground; out of the water any edge up to 2.7 m above it, quay walls up to 10 m, over a railing of 1.4 m |
| Falls | harmless up to about 4 m, deadly from about 20 m |
| Breath | 28 s, then 7 health per second |
| Hunger | see `vitals.ts`; starving only makes tired, it never kills |
| Out of a moving car | from 6 m/s one falls and is hurt; with more than 4 m of air below the door it is a jump, unhurt |
| Parachute | jump key after 1.1 s of falling, 22 m above the ground or higher; the enter key cuts it away |

## For other modules

- `lock(reason)` for dialogs, `beginActivity(id, pose)` for sitting and eating: `pose.position` is where the soles would be, `end()` puts the player in front of the seat.
- `knock(velocity)` throws the player; he lies, gets up and is free after about two seconds. `faceCamera(true)` while a weapon is drawn.
- `position` is the picture. For physics read `body`.
- People and animals are no walls: they push the player softly aside.

## In the water

- **Out:** swimming against a wall is enough. With the jump button (`Yukarı` on a phone) the way out may be on any side. Whoever floats beside a quay is told so once.
- **Under water** one swims where one looks, but only after diving. Whoever fell in comes up by himself, whatever is pressed: the camera behind a swimmer looks slightly down, and
  that alone kept people below the surface until they drowned (#57).
- **Where the sea is:** the map knows it in squares of a metre and calls the place under a pier land. For a body below the water line the squares around count, and ground below
  −0.25 m near the sea is its bed (`atSea`). Without this the swimmer was put on his feet on the bottom beside every exact wall.
- **From a boat:** `Rider` looks for a quay on all sides of the hull before it lets anybody step into the water.
- `coast.test.ts` lets the player fall in, swim out and leave a boat at about seventy places between Bakırköy and Baltalimanı. A new quay or pier: add its place to `AREAS`.

## Traps

- The keys of a cheat code are also keys of the game: the player listens to `cheat:used` and stands up, because the C of a code makes him crouch.
- The contact force of a parked car is as large as that of a moving one: `hitBy` counts only what the car itself was doing.

## Debugging

F3 → *Player*: mode, position, speed, hunger, *invincible*, *300 m up* (for the parachute). A module that does not react: `owi.services.get('player').mode`. Without `characters` a jointed doll is shown.
