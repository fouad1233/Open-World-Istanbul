# render

Owns the renderer, the scene, the camera and the picture of every frame. Everyone else adds objects to `render.scene` and moves `render.camera`.

```mermaid
flowchart TB
  G[gpu.ts<br/>WebGPU device, WebGL2 fallback] --> S
  Q[quality.ts<br/>presets, first guess] --> S
  AU[automatic.ts<br/>the preset nobody has chosen] <--> S
  K[calibration.ts<br/>right preset and size, behind the first loading screen] --> AU
  CC[card-clock.ts, ballast.ts<br/>what a picture costs at full speed] --> K
  AU <--> FM[(fit-memory.ts<br/>one answer per card and wish)]
  V[governor.ts<br/>holds the wanted pace in auto] --> AU
  A[app/pace.ts<br/>Hz, target, battery, load] -->|PACE| V
  HW[governor-heat.ts<br/>does the device throttle?] --> V
  R2[rehearsal.ts<br/>one of every kind of thing, before it is met] --> H
  H[shader-gate.ts<br/>new shaders in the background] --> P
  H --> Q[quick-draw.ts<br/>what has not changed is not asked again]
  R[bookkeeping.ts<br/>the records of what has left are closed] --> P
  S[render-system.ts<br/>RenderService] --> M[matrices.ts<br/>one matrix pass per frame] --> P
  subgraph P[post-chain.ts]
    direction LR
    Z[occluders.ts<br/>walls first, ground last] --> A[scene pass<br/>HDR + depth] --> MB[motion.ts<br/>blur of fast travel] --> AO[ambient-occlusion.ts<br/>GTAO, half size<br/>contact.ts on medium] --> PE[small-picture.ts<br/>effects of other modules:<br/>light shafts] --> B[bloom<br/>quarter size] --> L[look.ts, grade.ts<br/>film curve, colours of the hour, 8 bit] --> F[steady.ts<br/>smoothing over time and enlarging,<br/>sharp surfaces, vignette, noise]
    L -. antialias: fxaa .-> X[edges.ts, enlarge.ts<br/>smooth outlines in one picture, FSR 1]
  end
  P --> C[(canvas in #game)]
  P --> MI[mirror.ts<br/>the city below the water, every 2nd or 3rd picture] --> MK[(kit/render/mirror.ts<br/>sheet, smeared)]
  MT[mirror-things.ts<br/>the largest 150] --> MI
  A -. 32×18 picture, 5 times a second .-> X[exposure-meter.ts] -. exposure .-> L
  S --> D[device-loss.ts<br/>message + reload]
```

| File | Job |
| --- | --- |
| `gpu.ts` | asks for the limits a city needs, reversed depth buffer, falls back to WebGL2; gives the camera the depth of the card before anything is drawn |
| `card-clock.ts` | how long the card works on a picture: by its own clock, otherwise by the time until everything is done |
| `ballast.ts` | work without use before every picture while the card is measured: it keeps the card at full speed and busy until the picture is ordered |
| `quality.ts` | the four presets, first guess from card, memory and screen, pixel budget per level; phones by the name of their chip, because Chrome keeps WebGPU from some of the strongest (Samsung Xclipse). Above `low` a phone gets half the pixels and one shadow map |
| `automatic.ts` | the preset nobody has chosen: takes the answer of an earlier start or begins a search, breaks it off, lets the governor work, and decides what is written down and for how long, see *The right picture for a card*. Knows neither three.js nor the page; `RenderSystem` tells it about pictures and does what it says |
| `calibration.ts` | the search: measures behind the loading screen and picks preset and size of the scene |
| `fit-memory.ts` | the answers, one per card and wished frame rate, with the pixels they were measured with; and the note that stands there while a search runs |
| `simulated-start.ts` | only for tests: a card, its clock, a processor, shaders and a street in numbers. `automatic.test.ts` runs whole starts with it. What `RenderSystem` tells the search (card lost, page closed, picture that fails, another screen) is in `render-system.test.ts` |
| `post-chain.ts`, size of the picture | the scene has as many pixels as the preset and the governor allow (never under 0.65 million), the canvas has more (`canvasPixels`), and `steady.ts` (with fxaa: FSR 1) enlarges the one to the other; a canvas that is too small would be smeared by the browser, which is what a Retina screen shows as fog. Off without a graphics card; `?fsr` shows it there too |
| `bookkeeping.ts` | repairs of three.js 0.188: the record of a thing ends with its geometry (otherwise about 40 MB stay behind per quarter), shared buffers are not destroyed under everybody's feet, a thing that leaves before its shader was written has none written (it would have no lights in it, see *New shaders*), shaders stay for whoever comes back; with WebGL2 the exposure meter is read between two frames, otherwise the page waits for a whole frame each time |
| `shader-gate.ts` | builds new shaders in the background and leaves out of the picture what has none yet; without it a hundred new shaders freeze the browser for seconds |
| `rehearsal.ts` | puts a stand-in of every kind of mesh in the scene, hidden or not, through all passes without drawing it: behind the loading screen and the menus several at once, while playing one every 6 pictures |
| `matrices.ts` | one matrix pass per frame; only what moved, hangs elsewhere or was written by hand gets a new world matrix |
| `quick-draw.ts` | three.js asks every value, texture and buffer of every thing in every picture. Here each kind of thing (shader, material, pass) is looked at once, a single thing sends only what is new about it; 90 % of the things take this short way. `owi.services.get('render').renderer.quickDraw.on = false` switches it off to compare |
| `governor.ts` | holds the pace the player wants (`PACE.target`, at most 60): render scale first, in steps of 5 to 10 %, after two slow decisions in a row (under 90 % of the wanted pictures); then, below 70 % for 4 s (15 s on a card that was measured), the preset. A poorer preset begins with no more pixels than the richer one had last; when it is no faster the richer one comes back. Never sharper than the calibration has found. A step up that failed is taken back alone and every failed attempt doubles the wait, so it does not swing; after a bad moment that no step up has caused the pixels come back within a minute |
| `governor-heat.ts` | tells a device that throttles from a scene that is heavier, see *Staying cool* |
| `post-chain.ts` | builds the effects of a preset; a new quality builds a new chain. When the scene gets smaller or larger than the canvas another last pass takes over; the old one paints on until its shader is there, otherwise the canvas would be black for a few pictures |
| `steady.ts` | smoothing over time and enlarging in one step: moves the camera by parts of a pixel, keeps the past, runs the passes, see *Smoothing over time* |
| `steady-way.ts` | shader in the size of the scene: where the surface of every pixel was one picture ago, whether it was in sight, whether it is a thin line |
| `steady-mix.ts` | shader in the size of the canvas: mixes the small picture into the past and pulls a past that does not fit towards what is there now |
| `steady-math.ts` | places inside a pixel, what counts as a cut |
| `movers.ts` | boxes around cars, trams, people and animals: what moves by itself takes its past from where its box was |
| `edges.ts` | FXAA 3.11 and the sharpening of FSR in one pass, in the size of the scene; only with `antialias` fxaa. `steady.ts` borrows the sharpening |
| `enlarge.ts` | only with fxaa: the enlarging of FSR in the last pass, straight onto the canvas; calm places cost four reads. Left out when the scene has at least 96 % of the canvas |
| `occluders.ts` | order of drawing: a depth-only twin of the house walls first, then people, the city, paving, terrain, sky. Cards that draw in tiles (Apple, Mali, Adreno, PowerVR) go without the walls and get leaves last |
| `light-math.ts` | three's light for glossy materials, same result with less work |
| `mirror.ts` | the world upside down below the sea, or below a wet street: see *Mirror* |
| `mirror-math.ts`, `mirror-things.ts` | camera in the mirror, near plane laid into the water for all three ways of counting depth; what gets the layer of the mirror |
| `ambient-occlusion.ts` | GTAO from depth only, blur along surfaces, upscale without halos, fades out by 1.8 km |
| `contact.ts` | occlusion of `medium`: seven looks in a third of the size, for a sixth of the price of GTAO |
| `small-picture.ts` | paints an effect in a part of the size, blurs it along surfaces, enlarges it along the depth; one read where the surface goes on |
| `look.ts` | film curve with real blacks and soft highlights (no logarithm, no power), white balance by day and by lamplight, vignette |
| `grade.ts` | colours that follow the sun, the clock, rain, fog and snow: see *Colours* |
| `motion.ts` | blur of fast travel; what rides along stays sharp: see *Motion blur* |
| `exposure-meter.ts` | 1 by day, 2.4 at night, corrected by half of what the meter reads |
| `default-light.ts` | midday light when there is no `environment` |
| `bench.ts` | test street, only with `?bench` |

## Presets

| | low | medium | high | ultra |
| --- | --- | --- | --- | --- |
| Most pixels | 0.95 M | 2.1 M | 3.7 M | 8.3 M |
| The same on a screen with ratio 1.5 or more | 0.76 M | 1.7 M | 3.0 M | 8.3 M |
| Shadows (map, cascades, metres) | 1024, 1, 90 | 1536, 2, 160 | 2048, 3, 260 | 3072, 4, 400 |
| Occlusion / bloom | no / no | contact, GTAO from high on / yes | yes / yes | yes / yes |
| Antialiasing | over time | over time | over time | over time |

Shadows switched off in the settings: `shadowCascades`, `shadowMapSize` and `shadowDistance` are 0; the module that owns the sun turns `castShadow` off.
`auto` starts with a guess and measures behind the first loading screen. A fixed level never changes by itself. A card that is too weak for the next preset but has room left gets
up to 1.5 times the pixels per side of its own (`SCALES` above 1), and then also the canvas of the next preset: on a Retina screen `low` goes from 0.76 M up to 1.7 M on a canvas of 3.7 M.

## The right picture for a card

```mermaid
flowchart LR
  B[ballast<br/>10 ms and more] --> P[picture] --> B
  P -->|end of the picture − end of the ballast| T[ms at full speed]
  T --> Q{fits into the room?}
  Q -->|yes, with room for the next preset| U[richer preset]
  Q -->|no, but 81 % of the pixels may| S[measure at 90 %]
  Q -->|no| D[poorer preset, two at once if there is no hope]
  Q -->|yes, nothing richer fits| M[more pixels] --> E[(answer: preset, scale, ms)]
  S --> E
  U & D --> P
```

Room per picture: 10 ms at 60 pictures a second (60 % of the time), 16.7 at 30 (half of it), on phones always 10. A richer preset with four fifths of its pixels beats a poorer one.

**The loading screen stays until the answer is there** (`PACE.measuring`), four minutes at most. Whoever begins with a guess because it opened too early is only measured at the next start. Work for the processor in
the background does not change the answer: five pictures in a row over 400 ms send a card down only when its clock does not say that the picture fits.

**What is written down, and for how long.** The rule: what was measured lasts, everything else is a doubt, so that the card is measured at the next chance.

```mermaid
flowchart TB
  S([start, or another wish]) --> N{note for this card<br/>and this wish?}
  N -->|none, too old, or the window has<br/>over 1/3 more pixels than measured| M[search behind the loading screen]
  N -->|yes| P[play, the governor holds the pace]
  M -->|before a picture is weighed| G[(poorest preset so far<br/>2 hours)]
  M -->|answer| A[(preset, scale, ms, pixels<br/>30 days)] --> P
  M -->|clock of the card said nothing| D[(3 days)] --> P
  M -->|card lost| L[(poorest preset so far<br/>3 days)]
  M -->|page closed, cover gone, another wish| X[(note is over at once)]
  P -->|poorer preset, or a richer one recommended| D
  P -->|the poorer one was no faster:<br/>held from now on| A
```

| What happens | What it means |
| --- | --- |
| card or tab die while the card is measured | the next start plays with the poorest preset the search had come down to and does not try again for two hours, after a lost card for three days |
| page closed or loaded again (`pagehide`), another wish, loading screen gone | nobody waited for the answer; the next start measures. The game goes on with the richest preset that was weighed and fits, never with one that was only being tried |
| the governor leaves a preset | the poorer one, 3 days. When it comes back because the poorer one was no faster, the old answer is written again with its old end and as `held`: the processor is the limit, so the preset stays as long as the answer lasts, only the size of the scene follows the pace, and nobody gets two loading screens in every session. A guess is not written again: then the poorer preset stays noted |
| the card has plenty of room (under 4 ms) | a richer preset for the next start, 3 days, only where no search has found an answer. One light view says little about a city |
| window more than a third larger | measured again, with a clock or without. A smaller window only leaves more rest, so its owner is not measured at every change |

The governor rests behind every loading screen and until the street around the camera has stood once since the start, a minute of play at most: pictures are slow then because things are being built. Before, it took that for a
weak card and changed the preset of 187 of 304 simulated devices behind the loading screen of their second start (#94).

**Why ballast.** The milliseconds of a card in play are no measure of its work. They run from the beginning of the first pass to the end of the last, so they contain every wait for the
processor in between, and a card with little to do lowers its clock on top. In ten minutes on a MacBook with M1 (30 pictures a second, `low`, 0.65 M pixels) they followed the time of the
processor: card = 10.2 + 1.4 × processor, r² = 0.91. Read were 15 to 20 ms; without pauses the same chip needs about 10. The version before took them at their word, chose `low` and never came back from the smallest scene.

Measured on the M1 of a GitHub runner (virtual, shares its card with a neighbour, no clock of its own: milliseconds per picture in six rounds at two places. *No pause*: one picture follows the other; *calm* = the best quarter of a second in the three calmest rounds. *30* and *60 a second*: from the first order until the page hears that it is done, which is what a clock in play sees too, plus the message and at 60 the queue):

| 1440 × 900 × 2, noon | Pixels of the scene | no pause, calm | no pause, median | 30 a second | 60 a second |
| --- | --- | --- | --- | --- | --- |
| `low` | 0.76 M | 9 to 10 | 12 | 24 | 35 |
| `medium` at 80 % | 1.07 M | 15 to 17 | 23 | 30 | 133 |
| `medium` | 1.68 M | 17 to 18 | 26 | 59 | 166 |
| `high` at 80 % | 1.89 M | 20 to 20 | 26 | 61 | 148 |
| `high` | 2.96 M | 25 to 29 | 38 | 82 | 187 |

Pixels are the smaller part of the price: `medium` with 0.6 M fewer of them saves two milliseconds, `low` saves seven, and `low` with 1.71 M needed 11 in one good series. A piece of work that always is the same
took 4 to 9 % longer there with long pauses than without, so on that machine the clock hardly falls; how much of the difference on a real MacBook is clock and how much is waiting is not known. Ballast takes both out.

**What is not proved.** That machine has no clock of its own and hears of finished work in bundles, so the calibration as a whole was only tried there with a stand-in: it runs through, changes presets, sizes and
canvas on a real Metal card and ends, but its milliseconds were useless. The numbers above come from pictures without a pause. The first answer of a real card with a clock is the line `measured:` in a report of the heat test.

**What `held` costs.** The governor tries one preset down, not two. In the simulation a few computers with a very slow processor (25 to 40 ms a picture) stay at 20 to 30 pictures a second in the preset that was measured, where `low` would give them 30 to 50.
Before, some of them came to `low` by chance, after covers in several sessions.

**Trap.** Work of seconds in one piece counts as a hung card, and the browser takes the card away. The first version let the ballast grow with the ordering of a picture, which takes seconds while shaders are built. `roundsFor` in
`ballast.ts` keeps it under 40 ms, and under half a second even when the clock tells nonsense.

A card without a clock (most WebGL2, the Galaxy S26) is asked as before: only for its preset, by the time until a picture is done, 10 ms at most. The pixels stay those of the preset. Its answer lasts as long as any other and holds for its window;
its milliseconds are 0, so the governor treats it like a guess: 4 s of patience, not 15.

## Rules for everyone who puts things into the scene

- **Freeze what does not move.** `object.matrixAutoUpdate = false` after `updateMatrix()`. For a whole tile: add it, call `tile.updateMatrixWorld(true)` once, then `tile.matrixWorldAutoUpdate = false`. A group with that flag in the first two levels under the scene is skipped with everything below it.
- **No huge triangles.** Ground, road and water polygons near the camera stay under about 100 m. In the software renderer of our screenshots a 1 km road flickered against the ground 2 cm below it; pieces of 20 m did not.
- Hide whole groups (`visible = false`) instead of many children: three.js still walks through every visible object once per pass (picture + each shadow cascade).
- Brightness: a sunlit white wall is about 1. Glow starts at 1.6 **after** exposure, so by day a lamp needs `emissive` 2 or more, at night about 0.7.
- Draw into your own texture in `update` or `lateUpdate`, with `renderer.setRenderTarget(...)` and back to `null`.
- Every mesh that hangs in the scene, hidden or not, gets its shaders ahead of time (`rehearsal.ts`): create pools at the start, not at first use. `await render.precompile(object)` does the same for a thing that is not in the scene yet, all passes included.
- Never touch `renderer.toneMappingExposure`; the meter writes it every frame.

## Effects of other modules

`render.addPostEffect(effect)` (`contracts/ext/render.ts`) puts a small picture on the light of the scene, before glow and film; what it returns takes the effect away again. The module writes only `paint`
(one pixel, black = nothing) and `blend`; size, blur, enlarging and life time are the business of `post-chain.ts`. While `active` is false no pass runs and nothing is read. The first eight pictures are painted
in any case, so the shaders are there before the fog comes. The name of a texture becomes an identifier in the shader: a space in it breaks the pipeline.

## Looking and measuring

- `?quality=low|medium|high|ultra` for one run. `?shot` uses `high`, no governor, and exposure without delay.
- Pictures take half the time with `?shot&quality=low`.
- `?webgl` forces WebGL2. `?only=render&bench=1000&time=22` is a night street with about 1000 meshes.
- F3, group *Render*: draw calls, times, memory, exposure; switches for every effect.
- Device loss by hand: `owi.services.get('render').renderer.onDeviceLost({ api: 'test', message: 'x', reason: null })`.
- WebGPU GPU times need the `timestamp-query` feature; without it `gpuMs` is the time until the card has finished, waiting included. The M1 of GitHub's runners has none.
- Measured again: `localStorage.removeItem('owi.render.fit2')` and reload, or another frame rate in the settings. `owi.services.get('render').fit` is the answer; the report of the heat test prints it (`measured: …`).
- A triangle with a corner exactly in the plane of the camera gets wrong shadows in the software renderer. Move the camera a little before you look for a bug.
- Processor time measured on the build server (thread time, tiny canvas, 1270 to 1290 draw calls): `low` 11.1 ms, `high` 14.5 ms, with WebGL2 10.4 and 11.7 ms. That is about 9 to 11 µs per draw call, and the profile shows it inside three.js and the browser, not in this module. Fewer draw calls are the only real saving.

## Mirror

After the picture the scene is drawn once more for a camera reflected in a plane: y = 0 while the card has painted a pixel of the sea (occlusion query of the sea mesh, `mirror.seaInSight`),
otherwise the wet street 7 to 14 m ahead (three heights give its slope). The reflected camera is mirrored a second time from left to right, so front faces stay front faces and every shader and pipeline of the
picture fits; `renderer.render` runs outside the pass node, so the records of the mirror are its own and the occlusion query is not disturbed.

- Size: a third of the scene along each side on `medium`, every third picture; half and every second on `high` and `ultra`. Not on `low`, not on phones: they keep `water/horizon.ts`.
- Surfaces read copies in `@kit/render/mirror.ts`, never the drawing itself: a wet street is in the drawing too. One `sheet` holds the image, 1 / distance and two smeared copies, because
  paving and terrain have room for one more texture (16 at most on many devices) and for no sampler; water reads `smeared`, which has coarser copies.
- With the distance a reader finds the place of a thing in an image that is up to three pictures old, so nothing swims.
- No depth pass of the walls, no sky, no small things. Shadow maps are drawn once per frame anyway and only read here.
- Cost on `medium` (1.68 M pixels), estimated from the size of the passes and from reading the shaders, not counted like the table below; painted share and overdraw are assumptions:

  | | sea in sight | wet street |
  | --- | --- | --- |
  | Drawing, 0.19 M pixels, a third of the pictures | 35 % painted, 1.4 times: 0.04 | all painted, 1.6 times: 0.14 |
  | Copies | 0.01 | 0.01 |
  | Reading it, per pixel about 250 / 10 on water (instead of 140 / 6 of the skyline), 320 / 21 on ground | 0.8 M: 0.09 | 0.6 M: 0.19 |
  | Sum, billions of operations per picture | 0.14, about 4 % | 0.34, about 7 % |
- Open: with `?webgl` the sea is mirrored but a wet street was not (probably the occlusion query never says that the sea is hidden); the processor time and a ride with a fast camera are not measured yet.
- F3 *mirror*. Off: no pass, targets of one pixel, one comparison per pixel of water.

## Smoothing over time

```mermaid
flowchart LR
  J[camera a part of a pixel aside,<br/>16 places in turn] --> S[small picture<br/>finished, 8 bit] --> M
  D[depth, both cameras] --> W[way: nearest of 9 pixels,<br/>place one picture ago]
  B[movers.ts<br/>boxes of what moves] --> W
  W -->|hidden then: no past| M[mix, on the canvas<br/>9 pixels now + the past in 5 reads]
  P[(past: colour,<br/>number of pictures)] <--> M --> R[sharpen, vignette, noise] --> C[(canvas)]
```

One picture of the scene has half as many pixels along each side as the canvas. Leaves are cut out hard and cover three to six of them, so the smallest movement switches whole pixels on and off, and FXAA
inside one picture cannot help. Here each pixel of the canvas collects up to 20 pictures while it stands and 7 while it moves fast.

- **What stands** needs no motion of its own: depth and the two cameras say where a surface was. **What moves** gets it from the box it lives in (`movers.ts`, the 48 largest in the picture, one draw call into the way), so no material
  has to know about it and the scene keeps one colour target. Wheels, leaves in the wind and waves have no way; there the rule below has to do.
- **People and animals** move in themselves as well, and nobody knows the ways of their arms and legs. As long as they walk their outlines are smoothed inside the picture (the filter of `edges.ts`, only on their pixels) and collect two pictures;
  with the rule below alone they would have steps as large as a pixel of the scene.
- **Drops, flakes, sparks, birds** are in a place for one or two pictures; in the mean of twenty they would be gone. Their materials leave a mark in the alpha channel of the scene picture (`fleeting` in `kit/render/fleeting.ts`), and
  marked pixels show what is there now, with outlines smoothed inside the picture. Whoever draws something small and fast without a box in `movers.ts` marks it too.
- **No ghosts**: a past that lies outside of what the nine pixels show now (mean ± 1.4 to 1.6 times their spread) is pulled to its border and counts for less. A surface that was behind something nearer has no past.
- **Thin lines** (wires, railings, glazing bars, leaves) are hit by one picture and missed by the next, which looks just like a ghost. A pixel that is brighter or darker than both its sides is marked for 20 pictures and its past may lie further off,
  but only while it moves like its surroundings: a pole in front of the hills or a car that went by leaves nothing behind.
- **First picture** after a cut: a soft reading of the nine pixels, nothing of the past. A cut is a jump of 3 m more than three times the last step, a turn of 40 degrees, another lens (`Eye`), a new size of the canvas, a new chain.
- **Noise for transparency** (`grainStep` in `kit/render/fade.ts`): with every picture each pixel gets another threshold, and the mean is real transparency. A shader with a noise of its own would keep its pattern: use `grain`.
- **Surfaces** are read as sharply as the canvas can show them (`surfaceDetail` in `kit/render/surface-textures.ts`), so standing still the picture is sharper than the enlarged one ever was.
- Both numbers are 0 outside of the picture itself (mirror, portraits, pictures of other modules) and with `fxaa`.
- Memory: 16 bytes per pixel of the canvas and 20 per pixel of the scene. Canvas 1833 × 1145 from 1020 × 637: 47 MB, before 5; `high` with 5.2 M from 3.7 M: 158 MB, before 30.
- **Cost.** Counted with `profile --card` (phone, 0.75 M pixels to 2.1 M, Taksim), passes with the film curve and after it: before 1.27 billion operations and 28 M reads, with the smoothing over time 1.84 billion and 50 M reads; the mixing has
  since lost about a hundred of its 556 operations per pixel, which is not counted. Measured on an Apple M1 (GitHub's virtual Mac, scene 1020 × 637, canvas 1833 × 1145, every pass drawn 80 times in a row, mean of two rounds): before *edges* 0.38 + enlarging 0.86 = **1.24 ms**, now way 0.39 + mixing 1.07 + sharpening 0.44 = **1.90 ms**.
- F3 *antialias* (0 none, 1 edges, 2 time) and *smoothing* (pictures collected, boxes). The presets ask for `traa`.
- `?shot` waits for eight pictures of the view (`render.settled`), a paused game for sixteen before it slows down.
- Trap: whatever is drawn while the camera is aside sees the moved projection. Effects that turn depth into places are right only because they are drawn in the same moment.

How calm it is, measured with `tools/qa/film/steady.mjs` at Çırağan Caddesi as on a laptop with Apple M1 (`low`). Mean distance of a pixel from the middle of the picture before and after, motion of the camera taken out, steps of 255; in brackets the sharpness (mean step between neighbours):

| | standing: before | now | driving: before | now |
| --- | --- | --- | --- | --- |
| Crowns | 0.74 (8.7) | 0.31 (12.9) | 7.27 (8.5) | 2.43 (8.7) |
| Edges of houses, trunks, kerbs | 0.31 (9.2) | 0.33 (11.2) | 9.58 (10.6) | 4.05 (11.7) |
| Walls | 0.09 (3.1) | 0.11 (3.7) | 3.19 (3.7) | 1.17 (3.7) |
| Road | 0.50 (4.6) | 0.27 (5.8) | 4.16 (4.1) | 2.64 (3.0) |
| Far city | 0.09 (6.8) | 0.23 (7.8) | 5.79 (9.4) | 3.91 (9.5) |
| Own car | – | – | 2.72 (3.5) | 0.67 (3.6) |
| Other cars, people | 0.63 (3.3) | 0.36 (3.5) | 10.70 (10.0) | 4.79 (7.4) |

The same on a real Apple M1 (GitHub's Mac, WebGPU, `low`) with everything that belongs to version 0.10.2: smoothing, trees that keep their shape, shadow maps that keep their grid, before → now:

| | standing | walking | 45 km/h | braking from 28 km/h |
| --- | --- | --- | --- | --- |
| Crowns | 1.35 → 0.23 | 4.54 → 0.40 | 7.73 → 2.39 | 6.47 → 0.73 |
| Edges | 0.70 → 0.33 | 3.20 → 0.55 | 8.29 → 3.35 | 7.36 → 1.30 |
| Road | 0.67 → 0.14 | 2.19 → 0.44 | 4.00 → 0.83 | 4.93 → 0.27 |

One whole picture costs there 40 ms instead of 38 (order to end, no pauses, medians of 150 pictures, virtual machine; single runs differ by more than that).

What the old picture owed its flicker to (one cause switched off at a time, crowns): standing 71 % to the wind on hard leaves, 17 % to the sharpening, nothing to leaf shadows and fades (but half of the flicker on the road is the shadow of moving leaves).
Driving 14 % to the sharpening and the enlarging, 3 to 4 % each to wind, leaf shadows and fades: the rest is one sample per pixel and nothing else.

## New shaders

A thing with a new kind of material appears as soon as its shader is built, usually a few frames later. `render.compiling` counts what is missing, `render.busy` also covers the search
for the right preset; the loading screen stays until neither is left. Pictures that a module draws once into a texture (`renderer.render` outside the frame) wait for their shaders as usual.
**Trap: a shader without sun.** A shader knows the lights that are in the list of the renderer while it is written, and it is filed for everything of the same kind. Between two pictures that list is empty. So a shader must only be written while
a picture is drawn; anything that asks a record for its attributes, buffers or shader at another time has one written in the dark, and the whole kind stays without direct light until the next change of preset. It looks like shadow, but no shadow of a tree
lies on it (#79). To find such a thing, look at the records that `renderer.backend.draw` gets for the camera of the player: one that receives shadow has `textureSampleCompare` in `getNodeBuilderState().fragmentShader`. The records of the mirror do not count.
Test pictures in software show the fault only by chance: with a second per picture hardly anything is ever left out for lack of time.

A change of preset builds every shader anew: the player sees the loading cover for a moment, and in play the governor only goes down, or back; a richer preset is recommended for the next start only to a card nobody has measured.

## Staying cool

A device gets hot when it does more than anybody sees. So:

- 30 pictures a second on every device until the player chooses another number, always a whole number of refreshes (`src/app/pace.ts`, setting *Kare hızı*); never more than 30 behind the start menu, 11 in a window nobody is working in;
- the governor lets the picture get sharper only up to the scale the calibration has found, and only while the card is busy for less than 75 % of the time of a picture, whatever its clock is. Without a measurement the limit is the room of the calibration;
- a paused game whose camera stands still is drawn four times a second;
- the preset is the richest one with which the card, at full speed, works half of the time at 30 pictures a second and 60 % at 60 (`calibration.ts`), not the richest one that just fits;
- **heat**: `governor-heat.ts` compares the time of the card per million pixels in the last minute (its cheapest quarter) with the dearer end of the first two minutes in the same kind of light. A quarter more, while
  the card is busy for 80 % of the picture = the device throttles (below that it may only have lowered its clock). Without a clock of the card (most WebGL2) it counts pictures that come late: 7 % more than usual, a minute long. Then one small step: 5 % fewer pixels per side, at most
  three, a minute apart. After two and a half cool minutes, or as long as the card is busy for less than 70 %, one step comes back;
- F3 *pace*: target, Hz, heat, battery, load. *Isı testi* in the settings (`src/modules/ui/heat-test`) writes all of it down for ten minutes;
- *Hız raporu* in the settings (`showFps`) prints one line to photograph: frame rate and target, longest frame, processor and card in milliseconds, preset, pixels of the scene → of the canvas, draw calls, triangles, WebGPU or WebGL2.

## Motion blur

```mermaid
flowchart LR
  V[speed of the own vehicle<br/>50 km/h nothing, 130 all] --> W[way in 1/240 s]
  B[boxes: own vehicle, 12 nearby that move<br/>place in the picture, turn, way] --> P
  W --> P[pixel: depth → place, 1/240 s ago → place<br/>under 0.75 pixel: done] --> R[6 reads between the two<br/>at most 2 % of the width] --> F[film curve]
```

- Only the way of the vehicle counts, read from its speed and not from the camera: looking around, shaking and changing the view blur nothing.
- A pixel in the box of a vehicle goes the way of that vehicle: none in the own one, twice as long for oncoming cars.
- Reads that land in the box beside the pixel, or clearly nearer than it, do not count: nothing sharp bleeds into the road. Glass and particles have no depth and go with what is behind them.
- Off on foot, in public transport without a vehicle of one's own, in the photo mode, on phones and with `prefers-reduced-motion`. It is a branch of the pass with the film curve: no pass, no target, no shader of its own.
- Trap: a new kind of vehicle on which people stand or sit in the open needs its space in `roomOf`.

## Colours

A look has lift, gamma, gain, contrast about the middle grey and saturation. `toneOf` mixes seven of them by height of the sun, clock, wetness, rain, view and snow;
the processor turns the result into one cubic per colour channel, so a pixel pays three multiplications and no power. Warm pixels (skin, wood, lamps) follow the saturation only by a third.
`natural` leaves the branch out and shows the bare film curve. The filters of the photo mode lie on top of the finished picture and stay as they are.

## What a picture costs the card

Added later, counted by hand from the source, scalar operations; `medium`, 1.68 M pixels, sum of a picture 3.8 to 5.6 billion:

| Pass | per pixel: operations / reads | per picture |
| --- | --- | --- |
| Grade | 40 / 0 | 0.07 billion, 1.2 to 1.8 % |
| Motion blur, below 50 km/h or off | 1 / 0 | nothing |
| Motion blur, pixels that hardly move (sky, distance, middle) | 45 to 70 / 1 | |
| Motion blur, pixels that move | 175 / 13, beside a vehicle 290 / 13 | with 35 % of such pixels 0.16 billion, 3 to 4 % |


Measured by counting: occlusion queries give the pixels every drawing really paints, the generated WGSL gives operations and texture reads per pixel
(both branches of a condition count in materials; in `edges.ts` and `enlarge.ts` they are weighted with the share of calm pixels in the pictures).
Preset `medium` on a Retina screen, canvas 3.69 M pixels. *Before* = one 2.10 M scene and three.js' own effects, *now* = 1.68 M. The new passes were counted with 2.10 M pixels too, and the numbers *now* are scaled from that.

| Pass | Pixels before | per pixel: operations / reads | Pixels now | per pixel: operations / reads |
| --- | --- | --- | --- | --- |
| Shadow maps, 2 × 1536² | every picture / every second | 14 / 0 | at most 30 / 15 times a second | 14 / 0 |
| Scene, painted pixels: Taksim / Galata at night / İstiklal | 2.8 / 4.3 / 5.7 M | 1330 to 1530 / 21 to 29 | 1.9 / 2.4 / 2.7 M | 1290 to 1560 / 21 to 27 |
| Depth of the walls | – | – | 0.8 / 1.4 / 1.1 M | 6 / 0 |
| Glow | 2.4 M in 12 passes, from half size | 26 / 4 | 0.5 M in 12 passes, from a quarter | 38 / 5 |
| Film curve, grade | 2.1 M, 8 bytes | 121 / 2 | 1.7 M, 4 bytes | 130 / 2 |
| Edges (and sharpening) | 2.1 M, 8 bytes | 150 / 13 | 1.7 M, 4 bytes | 130 / 10 |
| Enlarging | 3.7 M, 8 bytes | 552 / 12 | 3.7 M, on the canvas | 110 to 250 / 5 to 8 |
| Sharpening | 3.7 M, 8 bytes | 87 / 5 | in *edges* | |
| Vignette, noise | 3.7 M, canvas with depth | 26 / 1 | in *enlarging* | |

| Sum, billions of operations | before | now | |
| --- | --- | --- | --- |
| Taksim, 14 h | 6.8 | 3.8 | −44 % |
| Galata, 22 h | 9.2 | 4.3 | −54 % |
| İstiklal, 15 h | 11.9 | 5.6 | −53 % |

- With all 2.10 M pixels the savings would be 33, 43 and 44 %; the rest is the smaller scene of dense screens.
- Apple cards never painted hidden surfaces, so they gain only the effects and the smaller scene.
- A phone (0.75 M → 2.1 M) saves about 60 % of the effects by the same shaders; there is no glow and one shadow map. This is calculated from the numbers above.
- `high`: SMAA (three passes) became `edges.ts` as well, and nine comparisons per shadow are left only in the sharpest map. Not counted.
- 4 × MSAA was not taken: three.js keeps the four samples of 8 bytes in memory instead of only in the tile, the depth that particles and occlusion read
  would need a copy of its own, and leaves cut out by alpha as well as bright lamps would still have steps.
- Per pixel the scene spends about 900 operations on light, air and lamps, 1000 more in walls, 500 in paving, terrain and people. That is now the largest item by far.

### Counted by the machine: what is not seen is not calculated

`npm run -s profile -- --card` draws every pass a second time with shaders that paint how much they have calculated (`tools/qa/profile-wgsl.mjs`), and adds up all pixels.
A branch that is not taken costs nothing here, unlike in the tables above. It also prices some operations higher (a fade 7, a sine 4, a power 9), so compare its numbers only with each other.
Billions of operations for one picture, version 0.8 → now. *Now* takes the pixels of the old picture, because people never stand in the same place twice.

| Place | `medium`, 1.68 M pixels | phone, 0.75 M pixels |
| --- | --- | --- |
| Taksim, 14 h | 5.93 → 4.48, −24 % | 2.45 → 1.73, −29 % |
| Galata, 22 h, an alley full of windows | 6.58 → 5.17, −21 % | not measured |
| İstiklal, 15 h | 5.16 → 3.85, −25 % | 2.18 → 1.51, −31 % |

| Material, mean of the three places | Pixels | operations / reads before | now | What was left out |
| --- | --- | --- | --- | --- |
| Walls | 2.17 M | 2760 / 21.6 | 1900 / 18.1 | rooms behind blank wall, colours unpacked per pixel, dirt on glass |
| Landmarks | 1.34 M | 2169 / 10.8 | 1237 / 8.7 | noise for puddles and snow on dry days, glow of what does not glow |
| Streets | 0.87 M | 2303 / 17.5 | 1592 / 17.0 | the same noise, repairs outside of asphalt, joints away from kerbs |
| Ground | 0.46 M | 2130 / 26.1 | 1934 / 23.7 | the second kind of ground where there is only one |
| People | 0.37 M | 1973 / 10.7 | 1657 / 10.0 | light and air only |
| Things of the street | 0.14 M | 2239 / 10.7 | 1509 / 12.7 | as landmarks; other things were in sight |
| Plants | 0.09 M | 1835 / 9.9 | 1440 / 11.5 | snow; other plants were in sight |
| Sky | 0.86 M | 528 / 6.0 | 526 / 6.0 | – |
| Sea | hardly in sight | – | – | not measured |
| All passes after the scene | | 1.06 G per picture | the same | – |

Light and air, all branches counted: haze and mist fell from 282 operations and 2 reads to 182 and 1, and the mist among them is left out in clear weather. Its glow around the sun is worked into the table of the sky (`environment/sky/air.ts`).
Surfaces that turn away from the sun ask for no shadow, no cloud and no gloss (`environment/light/facing.ts`, `light-math.ts`), the sky is read from the cube *or* from nine colours, and no pixel looks for lamps while none burns.

- **The second witness does not confirm the size of the saving.** Processor time of the software card per picture: Taksim 2.66 → 2.53 s, Galata 2.36 → 2.62 s, İstiklal 3.37 → 2.45 s, phone 1.44 → 1.41 and 1.36 → 1.31 s, with two to six pictures each on a busy machine.
  It does skip branches (tried: 492 → 2 ms), but it also pays for vertices, uploads and above all texture reads, which fell by a tenth to a sixth. Real cards were not measured.
- The picture is the same: twelve views on `medium`, mean difference 0.00 to 1.37 of 255 (largest in the park and in rain, where leaves and drops move). `high` was not compared.
  A film of a drive (200 pictures) shows nothing new that pops or blinks except people, plants and signs one drives past; there is no film of 0.8 beside it.
- Left to do: reads (walls and ground still need about 20), the passes after the scene, skin.

### Air, contact and soft shadows

Estimated from the shader code, not measured, for `medium` with 1.68 M pixels of the scene; the share is that of 3.8 to 5.6 billion operations. All three together: 7 to 10 %.

| Effect | Pixels | per pixel: operations / reads | Sum | Share |
| --- | --- | --- | --- | --- |
| Light shafts by day: walk, two blurs, enlarging | 0.105 M, twice 0.105 M, 1.68 M | 630 / 10, 96 / 5, 25 / 2 | 0.13 G | 2.3 to 3.4 % |
| The same by night, 8 lamps, half of them in reach | as above | 550 / 1, 96 / 5, 25 / 2 | 0.12 G | 2.8 % |
| Contact occlusion: looks, two blurs, enlarging | 0.187 M, twice 0.187 M, 1.68 M | 430 / 12, 96 / 5, 25 / 2 | 0.16 G | 2.8 to 4.1 % |
| Soft shadows: looks; width of the edge | 1.0 M in the nearest map; a tenth of them | +75 / +3; +100 / +8 | 0.09 G | 1.5 to 2.2 % |

At noon in clear air and on `low` and phones the shafts cost nothing.
