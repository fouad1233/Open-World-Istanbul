# native

The game as a program **without a browser inside**. [ThreeRT](https://github.com/meshy-dev/ThreeRT) (MIT) runs the unchanged web build: our JavaScript on JavaScriptCore, three.js with its WebGPURenderer on [wgpu](https://wgpu.rs), the interface in a web view of the system that lies over the picture. The other program, with Chromium inside, is [`desktop`](../desktop/README.md). Why this way and no compiler to C: [`docs/native.md`](../docs/native.md).

```mermaid
flowchart LR
  json[host.json<br/>which commit of ThreeRT] --> host
  patches[patches/*.patch<br/>what we need and it has not] --> host[".host<br/>ThreeRT, cargo, npm"]
  page[index.html, src, public] -->|vite build| link[one script,<br/>files by their hash]
  host --> link --> game[".game<br/>threert-hybrid, runtime.js,<br/>sample.js, _assets, app.json"]
  host -->|cargo build| game
  game --> pack["build.mjs<br/>folder or .app, signature"] --> zip[(one zip per system)]
  zip --> try["try.mjs + first-minute.js<br/>plays the first minute"]
  game --> tab["tab.mjs + view.html<br/>looks like a page of Playwright"] --> play[tools/qa/play.mjs<br/>all play tests of the game]
```

| File | Job |
| --- | --- |
| [`threert.json`](../threert.json) | in the main folder, where ThreeRT looks for it: name, id, version. The id also names the folder with the saved games: never change it |
| `host.json` | the commit of ThreeRT that we build with |
| `patches/` | our changes to it, in the order of their numbers; the first lines of each say what and why |
| `build.mjs` | fetches and patches the host, builds the game with it, makes the program and the zip |
| `try.mjs` | starts a finished program and lets it play, or takes one picture in the picture mode of the game |
| `first-minute.js` | what is played: start screen, new game, ten seconds counted, some steps, a saved game |
| `tab.mjs`, `view.html` | the program as a page of Playwright: it runs without a window, a browser stands in for the system view that lies over the picture on a Mac and on Windows, with real mouse and keys |
| `icon.png` | the icon for phones, 1024 pixels |

## Build it

```bash
npm ci                                    # in the main folder
node native/build.mjs --zip               # needs Node 22.18 or newer, rustup, a C compiler; the first time takes about 15 minutes
node native/try.mjs --window              # its first minute, in a window
node native/build.mjs --script-only       # only the game anew, half a minute
npm run -s play -- --program native/.game --steps start,desk,body,cars,craft      # every screen and every vehicle, with real keys
```

- A Mac needs the command line tools of Xcode, Windows the C++ tools of Visual Studio, Linux `libjavascriptcoregtk-4.1-dev libx11-dev libxi-dev libxcursor-dev libxrandr-dev libasound2-dev libudev-dev`.
- `native/.host`, `.game`, `.target` and `dist` stay out of git.
- Building runs the build scripts of ThreeRT and of its packages. Take a newer commit only after a look at what changed.

## What is different in here

| In a browser | Here |
| --- | --- |
| IndexedDB | none: saved games are text in `localStorage`, which is a file in the data folder of the player (`TextStore` in `src/modules/gameplay/save/store.ts`) |
| photographs of the player | kept until the program is closed (`Album` in `src/modules/ui/photo-mode/album.ts` has nowhere to put them); *Cihaza kaydet* writes them into the Downloads |
| a link with `download` | the file goes into the Downloads and is shown there |
| choosing a file | none: a saved game cannot be brought in, its button is not there |
| `speechSynthesis` | none: the presenter of the radio is only written, never spoken |
| `OfflineAudioContext` | none: recordings are decoded at the rate of the device (`src/kit/music/decode.ts`) |
| audio elements | none: music is decoded in slices (`src/kit/music/slice-deck.ts`) |
| sizes on the page | known a moment after a thing was shown, on a Mac: whoever paints for a size listens to it with a `ResizeObserver` |
| a canvas in the interface | the view fetches its picture after every change. A full-screen canvas that is painted anew all the time (board games) is the most expensive thing in the interface |
| the console | the terminal the program was started from |
| `?heat=600` and other switches of the address | `--query "heat=600"` |
| module scope | the script is a classic one: names that the minifier gives lie on `window`. What the game puts there itself (`owi`) stands in `THREERT_GLOBALS` in `build.mjs` |
| ray tracing | `--mode hybrid` turns on shadows, reflections and light that ThreeRT traces, where the graphics card can do that. Not our picture, and slower |

**Debugging:** start the program from a terminal; errors of the page and of the graphics card are printed there. `node native/try.mjs --view "at=41.0256,28.9744&heading=200"` takes one picture to lay beside `npm run shot`.

## Android

Not built yet. `threert.json` passes `threert check`, and `node cli/threert.ts package --project <this folder>` in `native/.host` packs the game for phones (12 MB of script, 4,063 files, 315 MB). The program around it needs Google's Android SDK and NDK, whose licence somebody has to accept first: `native/.host/android/SETUP.md`.

## A newer ThreeRT

Change `commit` in `host.json`, run `build.mjs`. A patch that does not apply any more is either no longer needed (look first, the project grows fast) or has to be made again: change `native/.host`, `git -C native/.host diff > native/patches/<name>.patch`, keep its first lines.
