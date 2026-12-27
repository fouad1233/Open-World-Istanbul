# vfx — effects

Everything that smokes, burns, splashes, sparks or falls from a tree, for all modules, in at most five draw calls.

```mermaid
flowchart LR
  M[other modules] -->|"burst, emitter, skid, decal, ambient, fireworks"| V[vfx-system.ts<br/>VfxService]
  W[world tiles, season, wind] --> A[ambient/<br/>chimneys, fountains, fireflies, waves] --> V
  V --> E[effects/<br/>recipes: which particles, when, where] --> P[particles/<br/>pools and materials]
  V --> K[marks/<br/>decals and skid marks]
  J[jobs/atlas.ts + atlas/<br/>sprite sheet painted in a worker] --> P & K
  P --> D1["soft: sorted sprites"] & D2["streaks: light and drops"] & D3["chunks: solid bodies"]
  K --> D4[decals] & D5[skids]
```

## Use

```ts
const vfx = ctx.services.tryGet('vfx');
vfx?.burst('sparks', point, { direction: normal, scale: 0.7 });
const smoke = vfx?.emitter('engine-smoke', bonnet, { color: '#1d1d1d' });   // white, grey or black
smoke?.move(bonnet); smoke?.setRate(0.4); smoke?.stop();
vfx?.skid(vehicle.id * 4 + wheel, contact, 0.2, slip);                      // every frame while the wheel slips, 0 ends the mark
vfx?.ambient?.('fountain', basin, { scale: 1.5 });
```

- `rate` is a factor: 1 = the normal amount. `scale` 1 = a car (explosion), a camp fire (fire), a person falling into water (splash).
- `direction` is where it flies to. `exhaust`, `sparks`, `muzzle`, `blood` and `debris` need it.
- An explosion brings its own light, scorch mark, burning pieces and sparks. A fire flickers with a light of the `lights` service.
- Emitters may exist by the hundred: out of sight or out of reach they cost one distance test. When they come into view their
  older particles are created with a birth in the past, so a burning car never "starts" to burn.

## Weather, road and the switch

- `spray` over land (a car on a wet road) takes `ROAD_SPRAY`; over the sea it is bow water. Callers need not know.
- `exhaust` with a rate up to 1 is an engine's breath: scaled by `coldness()` (winter, night, snow), nothing in summer. A rate above 1 is a jet.
- Pollen and dust (`MOTES`) hang in parks while one looks towards a low sun (`effects/weather.ts`).
- F3 → Effects → `particles`: off hides all five meshes and skips the update.

## Cost

Counted at medium, about 2 MP, sprite fragment about 60 operations. Road spray of one car at full speed: 4 wheels x 11 mist puffs/s
x 0.65 s = 29 sprites of 0.5 to 2 m; seen from the chase camera about 0.6 screens of overdraw in the worst case (7·10^7 operations,
1.5 % of the 4.7·10^9 of a picture), drops under 0.05 screens. Motes: about 180 points of a few pixels. No new pass, shader or draw call.

## How it works

A particle is never simulated. Its path is a formula of its age (`particles/motion.ts`, the same in `motion-nodes.ts` for the
graphics card): start speed, air drag, gravity or heat, wind, bounces. The processor only writes 16 numbers at birth. That works
in WebGPU and in WebGL2 without compute shaders, and any moment can be shown at once.

Smoke must be drawn from far to near. The `soft` pool measures up to 1500 distances per frame and sorts by counting; more
particles take a few frames. Colour is stored multiplied by its cover, so flames (only add light) and smoke (hides) share one draw call.

`start()` waits for nothing. The sheet is painted in a worker; the shaders of the
five meshes are written behind the loading screen by the rehearsal of the `render` module, like those of every hidden mesh in the scene.

| File | Job |
| --- | --- |
| `vfx-system.ts` | the service, wiring, F3 panel |
| `effects/recipes.ts` | **all effects as data**: change numbers here |
| `particles/styles.ts` | **all kinds of particles as data** |
| `particles/`, `effects/`, `marks/`, `ambient/`, `atlas/` | see their READMEs |
| `dev/gallery.html` | contact sheet: three moments of every effect |

## Debugging

`npm run -s shot -- page src/modules/engine/vfx/dev/gallery.html --query "fx=explosion,fire,%2Bsmoke&time=22" --size 1500x900`
(`%2B` = `+` = emitter). F3 → Effects: counters, fireworks, explosion, confetti.
The picture is there for looking at one moment: paths are formulas, so the sheet jumps ahead instead of playing every frame.

Nothing visible? The sprite sheet is still being painted (first second), the effect is beyond its `reach`, or the pool is full:
emitters stop at 75 % so that bursts always have room.
