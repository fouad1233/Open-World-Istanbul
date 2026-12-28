# app — start-up

`src/main.ts` finds the module folders and runs the kernel. This folder holds the boot screen, the pace of the game and the screenshot mode.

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

## Pace

`pace.ts` measures the refresh rate of the screen from the refreshes that had no picture, and turns the wish into a whole number of refreshes: an uneven rhythm (one refresh, then two) looks worse than fewer pictures.

| Wish | 60 Hz | 75 | 90 | 120 | 144 | 165 |
| --- | --- | --- | --- | --- | --- | --- |
| 30: every device, until the player chooses | 30 | 37.5 | 30 | 30 | 28.8 | 33 |
| 40 | 30 | 37.5 | 45 | 40 | 36 | 41 |
| 60 | 60 | 75 | 45 | 60 | 72 | 55 |

- Nearest is a ratio, with a small preference for more pictures. 90 Hz with "60" gives 45: 90 would be half as much work again on top of what was asked for; whoever wants it takes *Ekran kadar*.
- While the right preset is looked for behind the first loading screen the pace is 60, so that the preset does not depend on the wish.
- The battery is known in Chrome (`getBattery`) and only goes into the report of the heat test.
- Results are in `PACE` (`@contracts/ext/pace.ts`): the governor of the render module works towards `PACE.target`.

`owi` in the console is the kernel itself: `owi.services.get('player')`, `owi.reports`.
