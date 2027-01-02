# Shots

What is filmed, one file per theme. `../shots.mjs` reads every `.mjs` here, so a new file needs no list.

```mermaid
flowchart LR
  P[galata.mjs<br/>match cut with the drawn city] --> S[../shots.mjs]
  W[water.mjs<br/>hook, Ortaköy, last view] --> S
  T[streets.mjs<br/>life of the city] --> S
  D[drive.mjs<br/>cars, police, screens] --> S
  K[sky.mjs<br/>air, sea, tea] --> S
  C[calm.mjs<br/>tea table, simit, cat] --> S
  U[tall.mjs<br/>upright, for the phone] --> S
  V[tall-sights.mjs, tall-rain.mjs,<br/>tall-jam.mjs<br/>upright: the city, the jam] --> S
  P & W & T & D & K & C -->|seen anew| U
  U -->|helpers| V
  Q[../../qa/play/film.mjs<br/>ride, fly] --> D & K
  O[../path.mjs<br/>orbit] --> P & W & T
```

| File | Shots |
| --- | --- |
| `galata.mjs` | `galata-golden`: the drawing of the city (`../graphics/roads.html`) ends on its first picture, so its camera is fixed |
| `water.mjs` | the three great pictures of the film and everything seen from the water |
| `streets.mjs` | he himself on foot, people, tram, rain, snow, animals |
| `drive.mjs` | with the interface of the game: taxi, chase, motorbike, the three long rides on the screens |
| `sky.mjs` | helicopter, stunt plane, leap, parachute, boat, carpet, the tea |
| `calm.mjs` | the calm part, close up: his tea at a table by the water, a bite into a simit, a hand on a cat; the furniture of the kit is set up by the shot, and the second of the clip is given to the body before every step |
| `tall.mjs` | 1080 x 1920 for a phone held upright (`--size 1080x1920`): shots of the other files with cameras of their own; the words stand between y 280 and 680, the hero below, map and speed at the bottom above y 1560. Its helpers (`turned`, `hud`, `also`, `lit`, `dimmed`, `close`) are shared with the three files below |
| `tall-sights.mjs` | upright: Hagia Sophia, the Maiden's Tower by day, the anglers (the camera is set from where the nearest one really stands), the red tram; one second each of snow, a ferry and Süleymaniye at night |
| `tall-rain.mjs` | upright: a taxi in the rain on its day lights (#136), he himself walking through it, the gate of the university in Gebze, a cat that turns its head |
| `tall-jam.mjs` | upright: 43 cars crawling over the Bosphorus Bridge, the motorbike between them, the parachute, the simit |

The fields of a shot are described in [`../README.md`](../README.md). Times are cut to `../sound/beats.json`; a shot is filmed half a second longer than the film needs it.

Debugging: a shot that looks wrong in one place only is tried fastest with `node tools/trailer/shoot.mjs <id> --stills 1 --samples 1 --size 640x360 --quality low`. Warnings of the page are printed with it.
