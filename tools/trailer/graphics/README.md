# Graphics of the trailer

Every piece is a page that can paint any moment of itself, `window.draw(t)`. `paint.mjs` asks for one picture after the other and hands them to ffmpeg, so the same command gives the same film every time.

```mermaid
flowchart LR
  map[("public/worlds/istanbul")] --> city["make-city.mjs<br/>streets, houses, landmarks as lines"] --> bin[("city.bin<br/>in the --data folder")] --> gl["city.js<br/>WebGL: the city as light"] --> roads[roads.html]
  kit["kit.js<br/>stage, letters, colours, movement"] --> pages["hook.html, words.html, code.html,<br/>devices.html, call.html"]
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

The dot of the İ, a pink stone with soft corners, as in the title of the game. In the hook it is the cursor that leaps onto the `i`; in `roads` the whole city begins with it and it ends above Galata Tower, which is the I; in the words it is the dot of the last İ or the full stop, one per phrase; in the last picture it falls onto `İstanbul` with the final chord. Nothing else is pink, except light that is new.

## Files

| File | Job |
| --- | --- |
| `paint.mjs` | the command; all switches are in its first lines |
| `kit.js` | `stage` (one picture: below, soft dark, letters with motion blur, above), `Line` (big letters, correct İ and I, tight), `head` and `Typed` (our own browser), easing |
| `hook.html` | black, `istanbul` is typed, the page bursts open |
| `roads.html`, `city.js`, `make-city.mjs` | 21,582 km of streets and 584,659 houses as light, down to the tower |
| `words.html` | every big word in both languages, each with its own entrance |

## Traps

- **A screen with film in it** needs `--film clip.mp4`: then the film shrinks with the screen. Without it the screen is a transparent hole, and a film that lies behind stands still while the hole moves.
- `.mov` is ProRes 4444 with **straight** alpha, as `overlay` of ffmpeg expects it. Everything is BT.709.
- Letters below 256 pixels snap to the grid of pixels and tremble when they move slowly; `sharp: 2` in `stage` avoids that.
- `make-city.mjs` loads the decoders and the model builders of the game itself. It is made anew when the script is newer than `city.bin` (seven seconds, 46 MB).
- The mono type is JetBrains Mono, or what the system has: no font file but Archivo is in the repository.
