# tools/qa/film — faults that only show in motion

```mermaid
flowchart LR
  P["play/film.mjs<br/>walk, drive, boat, flight, night"] --> F["Session.film<br/>even game time, one picture after the other"] --> J[(pictures + log.json)]
  J --> A[analyse.py] --> M[film.mp4, sheet.jpg] & X["pops.jpg<br/>before, change, after"] & B["blink.jpg<br/>what goes on and off"] & T["text: things that come and go,<br/>vehicles off the ground, changes of scale and exposure"]
```

A picture may take a second here; the film still shows an even flow, because the clock of the game only moves between the pictures.
What a film cannot show is how fast a real machine loads: the workers have all the time of the slow drawing. `npm run -s profile -- --drive 2000` runs in real time for that.

`analyse.py` moves every block of a picture over the one before and keeps what still differs: motion disappears, things that pop up stay.
Vehicles far below the ground at Taksim are in the tunnel.

## Is the picture calm?

```mermaid
flowchart LR
  S["steady.mjs<br/>stand, walk, drive, brake, cut; 30 pictures a second,<br/>1440 x 900 at ratio 2, low, ?fsr"] --> P["steady-page.mjs<br/>canvas without loss, depth, camera,<br/>boxes of what moves"] --> F[(folder per film)] --> M["steady.py<br/>every spot followed through three pictures"] --> N["numbers by region,<br/>flicker.jpg, regions.jpg"]
```

`node tools/qa/film/steady.mjs -o /tmp/s/now` films the street of the recording of issue #75 as its owner sees it, `python3 tools/qa/film/steady.py /tmp/s/before-drive /tmp/s/now-drive` says how far each pixel is off the middle of the
picture before and after once the motion of the camera (and of cars, by their boxes) is taken out: crowns, edges of houses, road, far city. `--crop x,y,w,h` puts the same crop of all films side by side, `--within` judges only a part.
`--without wind,leaf-shadows,grain,sharpening,smoothing` leaves causes out, `--films walk@istiklal/22/rain` goes elsewhere. A film of 1.5 s takes about two minutes. Traffic differs a little from run to run: 5 % say nothing.

## With and without

`compare.py without.png with.png out.jpg --title "Hacimsel ışık" --number 10 [--zoom x,y,w,h]` puts two pictures of one camera
one below the other (1280 wide, labels "KAPALI" and "AÇIK"), for reading on a phone.
The pictures come from one tour of `shot`: two lines with the same place, one with `set=` (a switch of the F3 panel off) or
`strip=` (`../strip.mjs` takes a technique out that has no switch: `noise,normal,roughness,ao,sky,sss,shadows`).
