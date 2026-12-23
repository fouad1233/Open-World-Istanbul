# app — start-up

`src/main.ts` finds the module folders and runs the kernel. This folder holds the boot screen and the screenshot mode.

```mermaid
flowchart TB
  html[index.html] --> main[main.ts]
  main -->|import.meta.glob manifest.json + index.ts| kernel[Kernel.boot]
  main --> boot[boot-screen.ts<br/>progress bar, error message]
  kernel --> run[Kernel.run]
  run -->|"?shot"| shot[shot.ts<br/>place the camera, wait for the world, window.__shot]
  shot --> tool[tools/qa/shot.mjs]
```

`owi` in the console is the kernel itself: `owi.services.get('player')`, `owi.reports`.
