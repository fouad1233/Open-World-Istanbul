# characters — everybody you see

Service `characters`: `create(look)` gives a handle, the module draws the person. Hundreds of people, all with different bodies, clothes and
movements, are **one draw call** (and one more per shadow map). The shader has no vertex buffers: it looks everything up in textures.

```mermaid
flowchart TB
  G[player, pedestrians, shops, crew] -->|play, hold, lookAt| P[person.ts<br/>wishes of one person]
  P --> AC[acts.ts<br/>words of the game to clips]
  P -->|far| CB[crowd-body.ts<br/>two rows and a share]
  P -->|the nearest 16, the player| LB[live-body.ts<br/>Animator, lean, aim, gaze, feet]
  SV[service.ts<br/>who is live, update] --> P
  subgraph W[workers: jobs/]
    LA[layer.ts<br/>pictures] & B[body.ts<br/>look to triangles] & C[clip.ts<br/>clip to matrices] & T[prop.ts<br/>thing in a hand]
  end
  SH[shapes.ts] --> B
  MO[motions.ts] --> C
  TH[things.ts] --> T
  LA --> CM
  B & C & T --> TA[(tables.ts<br/>vertices, triangles, rows of bones)]
  LB -->|one row of matrices per frame| TA
  P --> PI[picture.ts<br/>culling, level of detail, list of pieces] --> CM[crowd-material.ts<br/>one shader] --> S((screen, shadows))
  TA --> CM
  PI -->|the player, up to 10 m| HF[hero-figure.ts<br/>hero-material.ts] --> S
```

## How a person gets onto the screen

- A body is cut into **pieces of 64 triangles**. The list of a frame says: draw piece 812 for the person in line 7. All pieces of all people are one instanced draw.
- The person's line holds place, yaw, size, colours (`palettes` row) and **two rows of matrices with a share between them**.
- In the crowd these rows come from clips baked by workers, 6 to 24 a second. The nearest people have a skeleton of their own: one row in a small float
  texture, written every frame. Same shader, same moment of the same movement, so nobody sees the change (`promote`, `demote`).
- Levels: 6500 triangles up to 10 m, 1500 up to 36 m, 300 up to 260 m (`REACH` in `picture.ts`). For a quarter of a second both levels share the pixels in a dither pattern.
- **The table of movements holds what is being shown.** `walk+talk` is a movement of its own, for every sex and age, so there are far more than fit. When it is full, the one
  nobody has shown for the longest time (at least 2 s) makes room. If all are in use, people do the nearest relative (`relatives` in `motions.ts`: `walk.elder+talk.insist` ->
  `walk+talk.insist` -> `walk+talk` -> `walk`) and ask again after 8 s. The same relatives stand in while a loop is being baked, so nobody glides about standing still.
- Pictures of faces and cloth are decoded in workers (`jobs/layer.ts`); until all ten are there, people have plain faces and clothes.
- Until body and movement are there a person is **not drawn**, then fades in. There is never a T-pose.

## For those who use handles

- `speed` of `walk`, `run`, `sprint` = 1 means 1.35, 3.4, 6.6 m/s over the ground. Move the handle at that speed and the feet stand still; negative = backwards. Between the gaits it mixes by itself.
- Other clips: `speed` = playback rate. `crouch` and `push-cart` with `speed: 0` stand still; `carry` walks when a speed is given.
- `once`: back to standing afterwards; `knockdown` with `once` stays down until the next `play`. Clips that do not loop end by themselves.
- `upperBody: true` puts a clip on top of walking, standing or sitting, until it ends, until a clip for the whole body that is no gait, or until `play('idle', { upperBody: true })`.
- `hold('tea')` also lifts the forearm; bags hang, umbrellas are held high, weapons are carried low (`styleOf` in `acts.ts`). Phone, fishing rod, broom, saz and the glass of `sit-tea` come with their movement when the hand is empty.
- `lookAt(p)` copies the point: call it again while the target moves. With `aim` and `shoot` the whole trunk turns to it.
- **Sitting:** the origin is on the floor under the hips, 0.45 m below a chair and 0.30 m below a car seat. Short and tall people are moved so that all of them touch the seat.
- `playClip('sit-ride.motorcycle')` plays clips that have no name in the contract; `speechPoint(out)` is the place for a bubble.
- `detail: 'hero'` = always a skeleton of their own and exact feet on slopes: the player and people in a conversation. Everybody else gets one when they come close.
- **On something that moves:** `ride(place)`. `characters` belongs to the engine and draws in its `lateUpdate` *before* any `lateUpdate` of the gameplay: whoever moves a
  figure there is one picture late, half a metre at 30 m/s, and with uneven pictures the driver swings back and forth through the boot. `place` is called when everything
  has moved (all `update` hooks are over), for every picture, also when the movement of the figure is worked out less often.
- Always `dispose()`: colours, lines and bodies are counted.

## Files

| File | Job |
| --- | --- |
| `format.ts` | sizes of the tables, shared by worker, processor and shader |
| `pack.ts`, `clip-rows.ts`, `half.ts` | bodies, things and clips as numbers for the tables |
| `body-class.ts` | skeleton of one sex and age: matrices, fists, clip library |
| `tables.ts` | the textures, ranges inside their layers |
| `hero-figure.ts`, `hero-material.ts` | the player close by: a mesh of its own with 36,000 triangles, one draw call, head and hands from photographs (`jobs/hero-skin.ts`); bones, shadow and everything else as for the others |
| `view-cone.ts` | what the camera sees |
| `dev/` | the module on an empty plane, see its README |

Measured in `dev/crowd.html` (build server, thread shared with 25 others): see the end of `dev/README.md`.

## Debugging

F3, group *People*: counts, triangles, time, fill of the tables, how many movements made room and how many found none. `no room for the movement` in the log (once): everything in the table is
in use at the same time; more `rows` in `SMALL`/`LARGE` of `service.ts`, at most 256 layers.
Black people = normals are lost: variables that change inside `If` of a TSL function must be used after it (see `crowd-material.ts`).
Somebody stays invisible: `tables` are full (*no room for*), or a job failed; the log names the body.
