# camera — what the player sees

```mermaid
flowchart LR
  input[(input.look, buttons)] --> system{{CameraSystem<br/>chooses the view, blends, writes}}
  player[(player, vehicle, carrier)] --> system
  system --> foot[FootView<br/>shoulder, aim, swim, glide] & eyes[EyeView] & chase[ChaseView] & hood[HoodView] & road[RoadsideView] & orbit[OrbitView] & free[FreeView] & shot[Shot]
  foot & chase & orbit & eyes --> boom[Boom<br/>keeps the picture out of walls] --> physics[(physics)]
  foot & eyes & chase & hood & road & orbit & free & shot --> pose[Pose] --> blend[Blend] --> shake[Shake] --> render[(render.camera)]
```

Runs in `lateUpdate`, when player and vehicles have their final place for this frame.

| File | Job |
| --- | --- |
| `camera-system.ts` | The service: modes, keys, cuts and blends, hides the player when the camera is inside the head |
| `boom.ts` | Length of the stick behind the player: a ball is moved along it |
| `foot-view.ts` | Over the shoulder with a frame for each situation, first person, orbit |
| `vehicle-view.ts` | Chase (distance from the size of the vehicle, field of view from its speed), bonnet or eyes of the driver |
| `stage-views.ts` | Roadside cameras, free flight, scripted shots, blend |
| `views.ts` | What every view receives and gives; view angles shared by all |
| `pose.ts`, `shake.ts` | Position, direction, opening angle; delay behind a moving point; knocks |

## Modes

| | |
| --- | --- |
| `follow`, `first-person` | on foot, the camera key switches |
| `aim` | by itself while a gun is drawn and the aim button is held |
| `vehicle`, `vehicle-close`, `vehicle-hood`, `cinematic` | in vehicles, the camera key goes round |
| `orbit` | around the player or the vehicle |
| `free` | flies: movement keys, jump and crouch for up and down, sprint = six times faster, wheel = speed. The world loads around it |
| `scripted` | `shot({...})` moves the camera; without a running shot `render.camera` belongs to whoever set the mode. `release()` gives it back |

## Rules of the boom

- In a vehicle the camera looks over cars, buses and lorries (`Boom.over` casts down at its place) and only ships and trains (`HUGE`) pull it in; it never comes closer faster than 30 m/s, so a slim thing that suddenly counts cannot throw it 5 m in one step.

1. Head → shoulder → camera are swept one after the other, so none of the three can be behind a wall.
2. The ball is as large as the corners of the near plane.
3. Shorter at once, longer after 0.22 s and slowly. A wider ball starts the movement before a wall is reached.
4. Posts and trunks are passed when both sides are open, there is room behind them and the map knows no house there.
5. Vehicles under 4.5 m radius do not count; the walls of the ferry or train the player stands in do.

## Debugging

F3 → *Camera*: mode, free length, *fly*, *shake*. `?camera=free` starts in free flight. A camera that jumps: watch *free length*; if it changes the boom has met something, otherwise look at the view.
