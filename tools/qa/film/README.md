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

## With and without

`compare.py without.png with.png out.jpg --title "Hacimsel ışık" --number 10 [--zoom x,y,w,h]` puts two pictures of one camera
one below the other (1280 wide, labels "KAPALI" and "AÇIK"), for reading on a phone.
The pictures come from one tour of `shot`: two lines with the same place, one with `set=` (a switch of the F3 panel off) or
`strip=` (`../strip.mjs` takes a technique out that has no switch: `noise,normal,roughness,ao,sky,sss,shadows`).
