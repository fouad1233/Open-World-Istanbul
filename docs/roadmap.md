# Next steps: heat, realism, desktop

*28 December 2026. One unit is about two hours of one agent. Gains are calculated from the operation counts in [`render/README.md`](../src/modules/engine/render/README.md), not measured on real devices.*

Light, people and plants make the picture real, not another engine. Work per pixel makes a device hot, not the number of objects. So: make room first, then spend it.

## Next days

| Step | Units | Visible | Card work |
| --- | --- | --- | --- |
| Heat test: the same 20-minute walk | 1 | nothing | – |
| 40 frames as default on phones and battery; fix 90 Hz and the governor (at 40 it reacts only below about 27) | 1 | slightly less fluid | −33 % if the device held 60 |
| Real branches in wall and ground shaders | 2 | nothing | −6 % |
| Count, then lighten light and air | 3 | nothing | −12 % |
| Electron packages for Windows and macOS | 2–4 | a program to double-click | same |

## Next weeks, in this order

| Step | Units | Card work |
| --- | --- | --- |
| Bounced daylight: probe grid around the player, then colours | 8 + 2 | +4 % operations, +25–33 % texture reads |
| Recorded walks | 6 | none |
| People react: make way, taunts, reactions that spread | 3 | none |
| Leaves and grass from CC0 scans | 5 | near zero |
| Stronger wear on walls, posters, cables | 2 | small |
| Recorded city sounds | 3 | none |
| Faces, hair and cloth for the nearest people | 6 | under 5 % (guess) |
| Heat-aware governor, pass check on phones, merged street furniture | 4.5 | less |

Whatever adds card work removes as much, or stays on `high` and `ultra`.

## Experiments

- Temporal upscaling with `TAAUNode`: 2 units, then 4 if nothing leaves trails.
- One street in Unity 6.7 URP: 6–8 units, own repository, after bounced light. Compare power and a blind choice of pictures.
- Two story missions: about 3 units.

## Not now

A full port (Unity: 90–140 units), a Nanite-like system, GPU culling, drawing in a worker, baked light for the whole city, hardware ray tracing.

## Facts that decide

- Limiting frames saves [up to 50 % of GPU power, up to 20 % of the system's](https://developer.android.com/games/optimize/adpf/gamemode/fps-throttling) on Android.
- Chrome's WebGPU on Samsung Xclipse is [still "TBD"](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status): keep WebGL2 good.
- three.js r188 has a [voxel probe baker](https://github.com/mrdoob/three.js/pull/35810): 23,328 probes in 202 ms on an Apple card. One sun, no lamps, no TSL colours.
- GPU culling in Assassin's Creed Unity gained [under 10 % of geometry rendering](https://advances.realtimerendering.com/s2015/aaltonenhaar_siggraph2015_combined_final_footer_220dpi.pdf).
- Arm: [no depth prepass](https://documentation-service.arm.com/static/67a62b17091bfc3e0a947695) on its cards.
- Ray tracing in WebGPU is [an open proposal](https://github.com/gpuweb/gpuweb/issues/535).
- Unity Personal is [not supported in containers](https://docs.unity.com/en-us/engine/7000.0/manual/building-and-publishing/docker/introduction).
- [100STYLE](https://zenodo.org/records/8127870) walks are CC BY 4.0; our rules allow only CC0: decision needed.
