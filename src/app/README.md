# app — start-up

`src/main.ts` finds the module folders and runs the kernel. This folder holds the boot screen, the pace of the game (at most about 60 pictures a second, fewer when nobody looks) and the screenshot mode.

```mermaid
flowchart TB
  html[index.html] --> main[main.ts]
  main -->|import.meta.glob manifest.json + index.ts| kernel[Kernel.boot]
  main --> boot[boot-screen.ts<br/>progress bar, error message]
  kernel --> run[Kernel.run]
  pace[pace.ts<br/>how many pictures a second] --> run
  run -->|"?shot"| shot[shot.ts<br/>place the camera, wait for the world, window.__shot]
  shot --> tool[tools/qa/shot.mjs]
```

`owi` in the console is the kernel itself: `owi.services.get('player')`, `owi.reports`.
