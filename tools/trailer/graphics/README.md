# Graphics of the trailer

Every piece is a page that can paint any moment of itself, `window.draw(t)`. `paint.mjs` asks for one picture after the other and hands them to ffmpeg, so the same command gives the same film every time.

```mermaid
flowchart LR
  map[("public/worlds/istanbul")] --> city["make-city.mjs<br/>streets, houses, landmarks as lines"] --> bin[("city.bin<br/>in the --data folder")] --> gl["city.js, light.js<br/>WebGL: the city as light"] --> roads[roads.html]
  kit["kit.js, move.js<br/>stage, letters, colours, movement"] --> pages["hook.html, words.html, code.html,<br/>devices.html, call.html, comment.html"]
  kit --> roads
  pages & roads -->|"draw(t), 30 times a second"| paint["paint.mjs<br/>browser, film in, pictures out"] --> out[(".mov with transparency<br/>.mp4, .png, contact sheets")]
  film[("clips of shoot.mjs")] -->|--film| paint
  shots["../shots.mjs"] -->|"camera of the match cut"| paint
```

```bash
node tools/trailer/graphics/paint.mjs <piece> --list                                  # its values for --set, and its length
node tools/trailer/graphics/paint.mjs words --set word=drive --lang en -o drive.mov
node tools/trailer/graphics/paint.mjs words --set word=drive --sheet 12 --under docs/pictures/karakoy-taxi.jpg -o look.jpg
```

## One idea holds them together

The dot of the İ, a pink stone with soft corners, as in the title of the game. In the hook it is the cursor that leaps onto the `i`; in `roads` the whole city begins with it and it ends above Galata Tower, which is the I; in the words it is the dot of the last İ or the full stop, one per phrase; in the last picture it leaps from behind "free" onto `İstanbul` with the final chord. Nothing else is pink, except light that is new and the cursor, which is the same stone standing up.

## In the film

Seconds of the film, as `../sound/beats.json` has them. What falls on a beat inside a piece is a value of it (`--set`), so a piece can follow another cut.

| At | Piece | Lies over |
| --- | --- | --- |
| 0 | `hook --film sunrise.mp4`, 4.2 s; the clip starts at 3.2 (`burst`) and goes on full size behind the piece | nothing |
| 3.75, 5.545 | `words` `film`, `tab` | the same clip |
| 7.854 | `roads`, 8.9 s: streets to 3.75, houses from 4.45, dive from 6.5, the tower stands at 8.4, white at the end (`flash=0`: none) | nothing |
| 16.749 | the shot `galata-golden` from its first picture, with `roads --set part=after` over it: the lines still lie on the real houses and go out | |
| 16.749, 18.934 | `words` `city` (exactly with the cut: its stone hangs where `roads` has left it), `scale` | the same shot |
| 21.174 | `code --film grey.mp4 --film finished.mp4`, or `code` over the grey clip and `code --set part=matte` as mask between the two; same camera in both clips | |
| 21.4, 23.414 | `words` `ai`, `code` | the same |
| 43.763 and on | `words` `drive`, `run`, `fly`, `jump`: 1.45 s each, above the HUD | |
| 60.95, 63.4, 65.65, 68.25 | `words` `sit`, `simit`, `stroke`, `tea`: the quiet answer to the four orders of the storm; the sugar falls at 0.75 | |
| 71.035 | `devices --film ride.mp4`, 10.37 s; begins as the full film, its moves lie on the bars at 2.644, 6.57 and 9.124. Upright (5.3 s) each device stands alone in the middle and what was typed runs under the table | nothing |
| 71.5, 73.85, 77.75 | `words` `limits`, `native`, `apk`: below the line on which the devices stand | `devices` |
| 81.406 | `call`, 14.6 s: title 1.2, free 4.14, systems 5.8, addresses 7.84, the dot lands at 10.46, with the final chord | the widest view |

`roads` takes long without a graphics card: one to fourteen seconds a picture, most where the camera falls and eight moments make one picture. `part=city` is the same for both languages, `part=counter` only the numbers, transparent. The software driver uses one core, so paint parts side by side with `--from` and `--to` and join them with `ffmpeg -f concat -c copy`; `--set blur=1 --size 960x540` is enough to judge a movement.

## Files

| File | Job |
| --- | --- |
| `paint.mjs` | the command; all switches are in its first lines |
| `kit.js` | `stage` (one picture: what lies below, soft dark, letters with motion blur, what lies above), `Line` (big letters, correct İ and I, tight), `head` and `Typed` (our own browser) |
| `move.js` | easing, springs, ways whose fastest moment lies on a beat; tested in `move.test.ts` |
| `hook.html` | black, `istanbul` is typed, the page bursts open |
| `roads.html`, `city.js`, `light.js`, `make-city.mjs` | 21,582 km of streets in the order in which a car from Galata would reach them, 584,659 houses, down to the tower. Timeline, WebGL, shaders, data |
| `words.html` | every big word in both languages, each with an entrance that says the same as the word; painted higher than wide (`--size 1080x1920`) they stand in the upper third and fill the width |
| `code.html` | the source of Ortaköy Mosque over its grey form; a line of light finishes the building |
| `devices.html` | laptop, desktop window and phone, all drawn with one single line, and what was typed to build each |
| `call.html` | the title, what it costs, where it runs, where it is |
| `comment.html` | the end of the upright film: a field for comments, "link" is typed and sent with the last chord. Its field and bubbles are our own, like the browser |

## Traps

- **A screen with film in it** needs `--film clip.mp4`: then the film shrinks with the screen. Without it the screen is a transparent hole, and a film that lies behind stands still while the hole moves.
- `.mov` is ProRes 4444 with **straight** alpha, as `overlay` of ffmpeg expects it. Everything is BT.709.
- Letters below 256 pixels snap to the grid of pixels and tremble when they move slowly; `sharp: 2` in `stage` avoids that.
- `make-city.mjs` loads the decoders and the model builders of the game itself. It is made anew when the script is newer than `city.bin` (seven seconds, 46 MB).
- What is true and what is drawn: the numbers count what has been painted up to that moment. From afar the houses are up to six times as high as they are, else one would not see them rise; they have their real height when the camera lands. Towards the edge of the map the light goes out over four kilometres.
- The mask of `code` has the small range of a film: `[mask]scale=in_range=tv:out_range=pc,format=gray[m];[finished][m]alphamerge[f];[grey][f]overlay`, and `code.mov` over that.
- The lines of `part=after` fit only while `../shots.mjs` holds the camera with which the clip was filmed.
- The mono type is JetBrains Mono, or what the system has: no font file but Archivo is in the repository.
