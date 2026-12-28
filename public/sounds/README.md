# Sounds

`pack-*.mp3` (3 MB) are our own work: all computed sounds of the `audio` and the `ambience` module, drawn once by [`tools/sounds/pack.mjs`](../../tools/sounds/README.md) (`near` also holds the takes of doors, gears, starter and handbrake from `cabin`). `real-*.mp3`, once there are any, hold recordings that took the place of a computed sound (`pack.mjs --real <folder>`); their sources belong into a table below. The other files are:

## Recorded sounds of the vehicles

Cut from real recordings by [`tools/sounds/cut.py`](../../tools/sounds/README.md); where every take lies is written in `src/modules/engine/audio/samples/takes.ts`.
MP3, mono, 32 kHz, 80 kbit/s, 1.3 MB together. A file is loaded when its first vehicle comes near.

```mermaid
flowchart LR
  F[freesound.org<br/>CC0 recordings] --> C[tools/sounds/cut.py] --> E["i3, i4, i6, v6, v8, v10, diesel, truck, bus,<br/>moto, scooter, outboard, marine, propeller, rotor"] & K["cabin: door, gear lever, handbrake, starter"] & S["street: horn, skid, air brake"]
```

**Licence.** All sources are **CC0 1.0** (public domain dedication). The licence was read on the page of each sound on 26 December 2026; no attribution is required, the authors are named with thanks.
The files were made from the MP3 previews that the site offers without an account.

| Source | Title there | Author | Used in |
| --- | --- | --- | --- |
| [66792](https://freesound.org/s/66792/) | InsideBus.wav | ViaTorci | `bus` |
| [71736](https://freesound.org/s/71736/) | Chrysler LHS tire squeal 01 (04-25-2009).wav | audible-edge | `tyre.skid` |
| [71737](https://freesound.org/s/71737/) | Chrysler LHS tire squeal 02 (04-25-2009).wav | audible-edge | `tyre.skid` |
| [158891](https://freesound.org/s/158891/) | Vespa Scooter PX 200 GS old exhaust wav | druki | `scooter` |
| [264864](https://freesound.org/s/264864/) | Marine diesel engine | AugustSandberg | `marine` |
| [322321](https://freesound.org/s/322321/) | Small plane (Cessna) engine start, idle, and takeoff. | JLWSound | `propeller` |
| [391671](https://freesound.org/s/391671/) | Chevrolet Caprice (motor at different speeds & driving away) | romanholtwick | `v6`, `v8` |
| [436589](https://freesound.org/s/436589/) | JM_TRANSPORT_EXT_Horn 01a - Car_Short_Mini Countryman.wav | Julien_Matthey | `horn.car` |
| [439251](https://freesound.org/s/439251/) | Car parking brake tighten and loosen .wav | devy32 | `vehicle.handbrake` |
| [448217](https://freesound.org/s/448217/) | vw diesel engine.mp3 | Evilmikie | `diesel` |
| [454201](https://freesound.org/s/454201/) | speed boat outboard motors low gear bubbling gurgling bassy2.flac | kyles | `outboard` |
| [496171](https://freesound.org/s/496171/) | Import car revs on Chassis Dyno with Turbo.wav | editboy23 | `i6`, `v6`, `v8`, `v10` |
| [504865](https://freesound.org/s/504865/) | air_brakes_loud_fade_out.wav | rabbydaw | `vehicle.air-brake` |
| [522220](https://freesound.org/s/522220/) | Vehicle_Car_Peugeot_308_Door_Close_Mono_.wav | Nox_Sound | `vehicle.door-close` |
| [522221](https://freesound.org/s/522221/) | Vehicle_Car_Peugeot_308_Acceleration_Idle_Mono.wav | Nox_Sound | `i3`, `i4` |
| [522225](https://freesound.org/s/522225/) | Vehicle_Car_Peugeot_308_Idle_Exterior_Loop_Mono_02.wav | Nox_Sound | `i4` |
| [546740](https://freesound.org/s/546740/) | Isuzu Diesel Engine Sound | ithoanglong26 | `truck` |
| [566550](https://freesound.org/s/566550/) | 200116 edited driving sequence, car door open close, keys, beeps, seatbelt, | TRP | `i3`, `i4`, `vehicle.starter` |
| [570907](https://freesound.org/s/570907/) | ferry outside deck motor.wav | bruno.auzet | `marine` |
| [585215](https://freesound.org/s/585215/) | Car Engine: Maserati GranTurismo Switch to Sport Mode and Launch | myeclecticself | `i6`, `v6`, `v8`, `v10` |
| [610771](https://freesound.org/s/610771/) | Ram 5.9 cummins-startup-idle.m4a | Therancher01 | `truck` |
| [637744](https://freesound.org/s/637744/) | outboard motor boat onboard high speed.flac | kyles | `outboard` |
| [641223](https://freesound.org/s/641223/) | bike, ignition, start, idle, working, rev, bmw f800gs | AlexanderChe | `moto` |
| [675264](https://freesound.org/s/675264/) | S07-08 Car gear shift lever.wav | craigsmith | `vehicle.gear` |
| [862786](https://freesound.org/s/862786/) | Helicopter interior of a Robinson | geoffvt | `rotor` |

The makes in the titles say what was recorded; the game itself names no brands. The V10, V12 and Formula 1 have no recording of their own: they are the
recordings of a V8 and a turbocharged six at the matching firing frequency. The upper loops of `v6` and `v8` come from that six as well.
