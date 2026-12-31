# The game without a browser

Is there a tool that turns three.js into a native program, and would the game be faster? Looked up on 30 December 2026 in the repositories, documents and release pages themselves; **read, not run**, unless it says measured or tried.

```mermaid
flowchart LR
  TS[our TypeScript<br/>and three.js r188] --> B[browser, Electron<br/>V8, Dawn] --> G[Metal, Vulkan, D3D12]
  TS --> H[native host<br/>another JavaScript engine,<br/>wgpu or Dawn in the same process] --> G
  TS --> C[ahead-of-time compiler<br/>machine code or C, C++] --> G
  W[WGSL shaders] --> G
```

## Where a frame spends its time

Measured with the heat test of the game (`?heat=600`) on a MacBook with an M1, version 0.10.1, level *low*, 30 pictures a second:

| | Milliseconds per picture |
| --- | --- |
| graphics card | 15 to 20 |
| processor, all our JavaScript | 3.6 to 7 |

Both work at the same time, so the slower one sets the pace. A compiler for our code can only shorten the second row. The first row is shaders: WGSL becomes the same Metal or Vulkan code whether a browser or a native program hands it over. **Fewer operations per pixel
make the game faster and cooler, another language does not** (#54).

What others measured: hand-written C++ is about as fast as V8 up to twice as fast in ordinary number code, two to five times with vector instructions ([Benchmarks Game](https://benchmarksgame-team.pages.debian.net/benchmarksgame/performance/nbody.html)). JavaScript compiled
ahead of time is not C++: a game on Static Hermes took 17.4 to 19.6 ms of processor time per picture, on V8 14.9 to 16.6 ([ThreeNative, #1023](https://github.com/ThreeNativeHQ/threenative-engine/pull/1023)). Nobody has published a measurement in which a compiled three.js game beats the browser.
On iOS the case is different: apps may not compile while they run, so V8 would only interpret there.

## What exists

| Project | What it does with three.js | Systems | Why it is not enough for us |
| --- | --- | --- | --- |
| [ThreeRT](https://github.com/meshy-dev/ThreeRT), MIT | runs `WebGPURenderer` r188 with TSL on JavaScriptCore and wgpu, no browser; workers, WebAssembly, Web Audio with panners, pointer lock; HTML over the picture on macOS and Windows | macOS, Windows, Linux; Android and iOS with a renderer of its own | the closest. See below |
| [react-native-webgpu](https://github.com/wcandillon/react-native-webgpu), MIT | three.js on Dawn inside React Native | iOS, Android, macOS | no DOM: the whole interface anew; WebAssembly in Hermes not shown |
| [Mystral Native](https://github.com/mystralengine/mystralnative), MIT | runs WebGPU JavaScript on V8, JavaScriptCore or QuickJS | desktop; phones only to embed | no DOM, workers on the main thread |
| [ThreeNative](https://github.com/ThreeNativeHQ/threenative-engine), MIT | keeps the interface of three.js over an engine in C++; can run stock three.js | desktop, Android | other renderer, r185 |
| [Perry Three.js](https://www.perryts.com/en/threejs/) | compiles three.js r186, HTML and CSS ahead of time to machine code | macOS, Windows, Linux, iOS, Android | a preview nobody can download; says itself that script-heavy scenes cost several times more than in V8 |
| [porth](https://github.com/endel/porth) on [Porffor](https://github.com/CanadaHonk/porffor), MIT | compiles to C, then to a program | macOS, Windows, iOS | WebGPU only on macOS, no Android, hardly any DOM; one person's experiment |
| [geatsc](https://www.npmjs.com/package/@geastack/compiler) with [Skytail](https://github.com/geastack/skytail) | compiles typed TypeScript with three.js r185 to C++ | macOS, Xbox | shown for one small WebGL game |
| [three.c](https://github.com/monteslu/three.c), [three-rs](https://github.com/oneilltomhq/three-rs), MIT | three.js written again in C and Rust | desktop | our 242,000 lines would have to be written again too |

Nobody offers what we would need from a compiler: an existing `WebGPURenderer` game with compute passes, workers, Rapier, Web Audio and an HTML interface, unchanged, as a program for macOS and Android. Writing one anew means doing what these projects have not finished in years.

## ThreeRT, tried

The folder [`native`](../native/README.md) builds the game on ThreeRT 0.3 (commit in `native/host.json`) with six patches. Tried on a real Mac of GitHub (Apple chip, macOS 26, its graphics card shared with other machines) and on Linux, with a graphics card that is only a program (Mesa llvmpipe):

| Question | Answer |
| --- | --- |
| Does the game start? | Yes. All modules run, the first minute plays by itself: start screen, new game, walking with the keyboard, saving and reading back |
| Is it the same picture? | Yes, laid side by side with the browser at the same place and hour: houses, shop windows with their lettering, people, water, shadows |
| How large is it? | The host is one file of 18 MB (Electron: about 200 MB). The game itself, 300 MB of map, music and textures, is the same. The zip for a Mac: 323 MB, with Electron 429 MB |
| Does all of it work? | Every screen, the shops, the phone, the big map, walking, cars, motorcycle, boat, helicopter, plane and parachute were played with real keys in the program on Linux, with the same numbers as in the browser (taxi: 119 km/h after 22 seconds, turning circle 8.9 m). What is missing: the table *What is different in here* in [`native`](../native/README.md) |
| What had to change in the game? | Saved games without IndexedDB, recordings without `OfflineAudioContext`, music without audio elements. A fault came to light that browsers show now and then (#121) |
| What had to change in ThreeRT? | Canvases in workers, `DecompressionStream`, shaders with `mix` and `smoothstep` of constants, a program with its files in the right place |
| Memory | On the Mac 4.0 and 4.6 GB a minute after the start. On Linux 6.1 GB against 3.4 GB of the browser at the same place, both with the textures of a software card in it; it grows to 7.3 GB after a long tour with all vehicles and stays there |
| Is it faster? | **No.** On the same kind of Mac, at the same place and size (1024 × 640): 23.9 and 23.3 pictures a second in two runs, the program with Electron 25.1; 143 and 182 seconds to the start screen the first time, against 153. The graphics card sets the pace, and it draws the same shaders in both. Our own code is not faster either: 7.3 to 8.0 ms per picture on JavaScriptCore against 5.5 ms on V8 (same machine and place, drawing switched off; plain arithmetic takes the same time on both). So a game that is faster and cooler needs leaner shaders (#54), not another program around it |

**Android** (31 December 2026): one APK of 365 MB, built and signed on Linux. On an emulated phone (Android 14, its graphics card a program, its processor translating the ARM code) it goes the whole way: start, *Yeni oyun*, the first question, the sticks and buttons under the fingers, Taksim over the whole screen. It holds 4.5 GB there. Speed, heat and sound are only for a real phone to tell.

Two faults came to light there that a phone could have shown, too: ray tracing would have been on, and a first picture that takes the graphics card more than two seconds would have ended the game with *Session error* (patch 6).

Open: sound that somebody has listened to, a Mac or a PC with a graphics card of its own, Windows, a real phone.
