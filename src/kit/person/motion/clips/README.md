# clips — the movements themselves

One file per part of life. A clip is a function of the phase (0..1) that sets controls: angles in degrees, places in metres on a body of 1.75 m.

```mermaid
flowchart TB
  I[index.ts<br/>CLIPS, ClipId] --> L[locomotion.ts<br/>gaits] & S[stand.ts<br/>waiting, leaning] & T[sit.ts<br/>chairs, cars, bikes]
  I --> C[social.ts<br/>talk, phone, dance] & F[food.ts<br/>meals, tea] & W[work.ts<br/>street work, music, prayer] & B[body.ts<br/>jump, water, ladder, car door] & X[fight.ts<br/>fists, guns, falls] & H[hold.ts<br/>an arm that carries]
  C & F & W -.weight, breath.-> S
  F & W & B -.poses of the seat.-> T
```

| File | Clips |
| --- | --- |
| `locomotion.ts` | `walk` `.tired` `.brisk` `.elder` `.stroll` (hands behind) `.heels`, `run` `.jog`, `sprint`, `flee`, `crouch` `.walk` |
| `stand.ts` | `idle` `.watch` `.folded` `.pockets` `.behind`, `lean` (wall 26 cm behind), `lean.rail` (rail 1.05 m high, 42 cm in front), `hands-up` |
| `sit.ts` | `sit` `.crossed` `.forward`, `sit-ground` `.knees` `.edge` (quay wall), `sit-drive` (`DRIVE_WHEEL`), `sit-ride` `.motorcycle` `.bicycle` (one turn of the cranks) |
| `seated.ts` | No clips: `sitInto` lays recline, pedals, wheel or stick of a real cabin on `sit-drive` and `sit-ride`, `leanWith` the lean of the vehicle |
| `food.ts` | `sit-eat`, `sit-tea` (table: `TABLE`), `stand-eat` (two hands), `drink` |
| `social.ts` | `talk` `.insist` `.direct`, `listen` `.folded`, `wave`, `phone` `.text`, `selfie`, `clap`, `dance` `.ciftetelli`, `halay` (neighbours 62 cm apart) |
| `work.ts` | `fish` (`ROD`), `sell`, `sweep`, `cook` `.doner`, `carry` `.walk`, `push-cart` `.wait`, `play-saz`, `pray` (open hands), `pray.namaz`, `pet` (for crowds) `.squat` `.kneel` `.bend` (arm led by `animals/touch`) |
| `body.ts` | `jump`, `fall`, `land`, `swim`, `tread`, `climb`, `pickup`, `enter-car`, `exit-car` |
| `hold.ts` | `hold.level`, `hold.high`, `hold.tray`: the right arm of somebody who carries something, for the mask `rightArm` |
| `fight.ts` | `guard`, `punch` `.jab` `.hook`, `kick`, `swing`, `aim` / `shoot` `.one` `.long`, `reload`, `throw`, `hit` `.back` `.head`, `knockdown`, `get-up`, `die` `.front` |

## A new clip

1. Start from `stand()`: the controls arrive like that. Feet: `plant(x, z)`; hands: `hand(x, y, z, { on, point, palm, elbow })` or `gripOn` for sticks and rails.
   `x` counts outwards on both sides. `on: 'head'` glues the hand to the head, so it follows a nod.
2. Movements with moments (`punch`, `drink`) are key poses for `keyed`; a key says only what changes. Rhythms are `wave` and `plateau` in the author function; loops use whole numbers of waves.
3. Something that moves over the ground is a `GaitSpec` for `gaitClip`: never move planted feet by hand.
4. Look at the sheet from the side and the front, then run the tests: they hold every clip to 1 cm of slide, 0.5° of closure, the joint ranges, 1.5 cm of reach and the floor.

`talk` and `listen` face the partner; halay dancers hold hands at the height of the shoulders, so place them exactly 62 cm apart.
