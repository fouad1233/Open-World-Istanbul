# player — the person you play

```mermaid
flowchart TD
  input[(input)] --> intent[Intent<br/>keys and stick → wish in the world]
  camera[(camera.yaw)] --> intent
  intent --> player{{Player<br/>mode: foot, swim, parachute,<br/>vehicle, activity, dead}}
  player --> body[body/<br/>Walker, Climb, Swimmer, Glider]
  body --> physics[(physics)]
  player --> rider[Rider<br/>which car, which door] --> boarding[Boarding<br/>walk, steal, get in] --> vehicles[(vehicles)]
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
| `rider.ts` | From the pavement to the seat and back; `boarding.ts` the way to the door, `driving.ts` the controls |
| `intent.ts` | What the player wants: direction, sprint, crouch (tap = switch, long press = hold), remembered jump |
| `vitals.ts` | All numbers of the body; no engine |
| `gait.ts` | Which clip at which rate, length of a step |
| `hospitals.ts` | Where one wakes up; a free place on the street |
| `body/` | Movement on Rapier: [README](body/README.md) |
| `look/` | Picture, parachute, stand-in doll: [README](look/README.md) |
| `stage.ts` | The whole player in an empty test world, only for tests |

## Numbers

| | |
| --- | --- |
| Stroll, run, sprint | 1.6, 4.1, 7 m/s; sprint lasts 24 s, rests in 9 s |
| Kerbs and stairs | up to 0.42 m without a jump |
| Climbing | 1.55 m from the ground, 3.6 m out of the water onto a quay |
| Falls | harmless up to about 4 m, deadly from about 20 m |
| Breath | 28 s, then 7 health per second |
| Hunger | see `vitals.ts`; starving only makes tired, it never kills |
| Parachute | jump key after 1.1 s of falling, 22 m above the ground or higher; the enter key cuts it away |

## For other modules

- `lock(reason)` for dialogs, `beginActivity(id, pose)` for sitting and eating: `pose.position` is where the soles would be, `end()` puts the player in front of the seat.
- `knock(velocity)` throws the player; he lies, gets up and is free after about two seconds. `faceCamera(true)` while a weapon is drawn.
- `position` is the picture. For physics read `body`.
- People and animals are no walls: they push the player softly aside.

## Debugging

F3 → *Player*: mode, position, speed, hunger, *invincible*, *300 m up* (for the parachute). A module that does not react: `owi.services.get('player').mode`. Without `characters` a jointed doll is shown.
