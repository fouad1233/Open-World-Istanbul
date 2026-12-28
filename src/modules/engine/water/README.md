# water

The sea around the whole city, the ponds in its parks, the wakes behind boats and the green murk below the surface.

- **One formula, two readers.** `wave-formula.ts` is written over an abstract algebra: the shader runs it with TSL nodes, `heightAt` with numbers. Boats float on exactly the waves that are drawn.
- **One disc to the horizon.** `sea-mesh.ts` is a polar grid around the camera whose triangles grow with distance: no levels, no seams, one draw call.
- **The map decides the mood.** Fetch (how far the wind can blow over water) gives each place an exposure 0..1: glassy in the Golden Horn, rough in the Marmara. The current of the Bosphorus is solved once as a potential flow and carries ripples, streaks and scum; east of Kartal and 20 km south of the city the Marmara lies still.

```mermaid
flowchart LR
  wind[globals.wind] --> bank[wave-bank<br/>32 headings, phases]
  bank --> cpu[heightAt / normalAt]
  bank --> nodes[wave-nodes]
  far[world.far] -->|job water/sea-map| map[sea-map<br/>exposure, depth, current, coast]
  tiles[world tiles] --> shore[shore-window<br/>distance to the wall, 2 m]
  map --> cpu
  map --> mat
  shore --> mat
  map --> horizon[horizon<br/>shoreline and city lights by direction]
  horizon --> mat
  mirror["@kit/render/mirror.ts<br/>the real shore upside down"] --> mat
  rip[ripples<br/>4 layers, one on the current] --> mat
  nodes --> mat[water-material]
  env[environment<br/>sky, rain, sun, fog] --> mat
  mat --> sea[sea-mesh]
  mat --> wakes[wakes]
  mat --> ponds[ponds]
  boats[addWake] --> trails[wake-trails] --> wakes
  sea & wakes & ponds & under[underwater] --> scene[render.scene]
```

| File | Job |
| --- | --- |
| `water-system.ts` | owns all parts, implements `WaterService`, moves everything with the camera |
| `wave-formula.ts`, `wave-bank.ts`, `wave-nodes.ts` | the formula; which waves run in this wind; the same waves as uniforms |
| `sea-grid.ts`, `current.ts`, `coast.ts`, `distance-field.ts`, `half-float.ts` | the coarse map of the whole city (32 m), computed in a worker |
| `sea-map.ts` | that map as textures and for `exposureAt` |
| `shore-field.ts`, `shore-window.ts` | exact shoreline within 512 m of the camera: foam, shallow water, bridge piers |
| `ripples.ts`, `textures.ts`, `rain-rings.ts` | everything too small for the mesh |
| `horizon.ts` | what stands on the shore in every direction: mirrored houses by day, columns of light at night; a direction with dozens of lamps is dimmed as a whole and its strongest lamps stand out, so the streaks stay apart |
| `optics.ts`, `water-material.ts` | Fresnel, water colour, glitter, foam |
| `wake-trails.ts`, `wakes.ts` | ring buffer of ribbon pieces (pure logic) and its mesh, all boats in one draw call |
| `ponds.ts`, `underwater.ts` | lakes above sea level (tile layer); veils around a camera below the surface |

## What the water mirrors

The sky is exact (`environment.skyColor`). What stands in front of it comes from the mirror image of `render/mirror.ts` wherever that has a picture, otherwise (`low`, phones, edges of the screen, F3 *mirror* off) from
the invented skyline in `horizon.ts`. The image is moved by a third of the slope of the waves (`WAVER`): with all of it the city would be torn beyond recognition in anything but a calm.
The lamps at night stay the long streaks of `horizon.ts`.

## Using it

```ts
const y = water.heightAt(x, z);                       // call it for as many points of a hull as you like
water.addWake(boat.id, position, yaw, speed, width);  // every frame; slower than 0.9 m/s leaves nothing
```

`heightAt` contains the waves of the wind, not the small bow waves of other boats.

## Good to know

- All shader positions are relative to `bank.origin`, which jumps in steps of 1024 m: single precision is not enough 40 km from the middle. Every texture tile divides 1024 m, phases are computed in double precision.
- Waves too short for the triangles or pixels become roughness (`lost` variance), so the glitter path stays as wide in the distance as it is nearby.
- The material writes premultiplied colour: reflections stay bright over clear shallow water.
- Without `world` there is open sea everywhere; without `environment` a plain sky is mirrored; without `jobs` the maps are computed on the main thread (slow start).

## Debugging

F3 → *Water*: wave height here, wake pieces, and a slider that overrides the wind. Everything can be looked at without the city: [`dev/README.md`](dev/README.md).
Black or missing water after a change of the material: run the playground with `--webgl` too, the GLSL compiler is stricter about uninitialised varyings.
