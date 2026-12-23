# kit/person/motion — how people move

Every movement of a person, written in code: 90 clips, soft changes between them, and live corrections (stairs, looking, aiming, wheels, blows).
No recorded data. Clips are baked into tables of joint rotations when first needed; playing them is one interpolation.

```mermaid
flowchart LR
  subgraph once["baking: once per body"]
    C[clips/*<br/>puppet strings in degrees and metres] --> S[solve.ts<br/>controls → pose, IK]
    G[gait.ts<br/>feet that roll, never slide] --> S
    K[keyed.ts<br/>key poses → curves] --> C
    S --> T[(Clip<br/>table of poses, steps, marks)]
  end
  subgraph frame["every frame"]
    T --> ST[stride.ts<br/>idle · walk · run by speed] --> A[animator.ts<br/>body, upper body, fades]
    T --> A
    A --> L[layers.ts<br/>lean, aim, gaze, recoil] --> F[footing.ts + ik.ts<br/>stairs, slopes, wheels] --> M[writeMatrices]
  end
  T --> CR[crowd.ts<br/>rows = frames, for instanced crowds]
```

## Use

```ts
const library = new ClipLibrary(makeRig(shape.joints));        // one per proportion: child, woman, man
library.warm(['idle', 'walk', 'run'], 4);                      // bakes for 4 ms, true when all are ready
const animator = new Animator(library, makeRig(person.joints));
animator.stride.speed = 1.4;                                   // metres per second over the ground
animator.stride.gait = { idle: 'idle.behind', walk: 'walk.elder' };
animator.onStep = (foot, speed) => sound.step(foot, speed);
animator.play(clipFor('wave'));                                // whole body, comes back by itself
animator.playUpper('phone');                                   // on top of the legs
animator.update(dt);                                           // -> animator.pose
gaze.update(animator.pose, rig, dt);                           // then the live layers, in this order:
footing.update(animator.pose, rig, dt, groundAt);              // lean, aimTorso, recoil, gaze, footing, reachHand
writeMatrices(out, 0, animator.pose, rig, shape.inverseBind);  // 26 x 12 floats
```

Crowds: `bakeCrowd(clips, rig, shape.inverseBind)` gives an RGBA float table, 78 texels wide (3 per bone). `crowdRow(clip, seconds)` = row to read,
its fraction mixes with the next row. At 15 rows a second all 90 clips take 8.4 MB; a crowd needs a dozen of them.

## What a caller has to know

- **Pose** = `Float32Array(107)`: 26 local rotations and the offset of the hips. Everything writes into arrays you own.
- **Phase 0 of every gait is the left foot coming down, 0.5 the right one.** That is why gaits mix without stumbling.
- **Speed** belongs to the clip (`clip.speed`, `clip.stride`). Move the person at `stride.speed` and the feet stand still on the ground.
- **Sitting**: the origin is on the floor under the hips. Put it `animator.seat` below the real seat (chair 0.45, car 0.30, motorcycle 0.80, bicycle 0.95 m).
- **Cars**: `enter-car` and `exit-car` keep the origin in the seat from the first frame to the last. The person starts `CAR_DOOR.side` to the left of it,
  on a road `CAR_DOOR.ground` below it, facing the front. For the right-hand door use `mirrorPose`.
- **Water**: the surface is `WATERLINE` above the origin, for `swim` and `tread` alike. **Ladder**: rungs every 30 cm, 40 cm in front of the origin; rise at `clip.climb`.
- **Falling**: `knockdown` ends exactly where `get-up` begins. `die` and `die.front` have no follower and hold their last pose. The body lies around the origin.
- **Things in hands** sit at `GRIP`, measured from the wrist: along the fingers, towards the palm, towards the thumb. Barrels lie along the fingers.
- **Marks** are moments of a clip: `strike`, `release`, `grab`, `fire`, `takeoff`, `ground`, `sit`, `close`, `out`, `in`, `rack`; `animator.onMark` reports them.
- `VARIANTS` maps each `AnimationId` to clips of equal meaning. Clips that need a certain thing or person are asked for by id, see [`clips`](clips/README.md).

## Files

| File | Job |
| --- | --- |
| `quat.ts`, `limb.ts` | rotations in flat arrays; two-bone IK for any proportions |
| `pose.ts` | pose, mixing, masks, adding, mirroring |
| `rig.ts` | joints of one body, forward kinematics, grip of the hand |
| `controls.ts` | the puppet strings: what a clip may say (`hand`, `gripOn`, `plant`, `swingLeg`, `free`) |
| `solve.ts`, `limits.ts` | controls → pose; ranges of the joints, wrists that stay inside them |
| `curves.ts`, `keyed.ts` | waves and plateaus; key poses → monotone curves |
| `gait.ts` | walking and running from a few numbers: speed, cadence, stance, foot roll, arm swing |
| `clip.ts`, `library.ts`, `variants.ts` | definition, baking and sampling; baked clips of one body; names of the game → clips |
| `stride.ts`, `animator.ts` | idle–walk–run by speed; playing, fading, steps, marks |
| `layers.ts`, `ik.ts`, `footing.ts` | breath, lean, aim, gaze, recoil; feet and hands to places; stairs and slopes |
| `crowd.ts` | matrices for shaders, crowd table |
| `measure.ts` | slide, closure, reach, depth, speed of joints: used by the tests and by the tool below |

## Look and measure

```bash
node --no-warnings dev/samples/motion-sheet.ts walk,sit-tea -o /tmp/a.png            # 8 phases, side and front
node --no-warnings dev/samples/motion-sheet.ts punch,kick --flat --phases 6 --turn 90,30 -o /tmp/a.png
node --no-warnings dev/samples/motion-layers.ts /tmp/b.png                           # stairs, slopes, gaze, aim, wheel, blows
node --no-warnings dev/samples/motion-measure.ts walk,run                            # numbers; without ids: all clips
```

Left limbs are blue, right ones orange, palms dark. `slide`, `MISS`, `LIMIT` and `LOW` in the numbers name the limb and the phase to look at.
A hand that flips over between two frames shows up in `fastest` (tests): usually the wanted `palm` and `point` are out of reach for that arm.
