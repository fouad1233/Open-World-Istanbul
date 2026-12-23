# water/dev

A strait of its own to look at the water without map, world streaming or models: quay, beach, creek, hills with houses, a bridge at 64 m, a lake and seven boats.

```mermaid
flowchart LR
  strait[strait.ts<br/>ground, houses, tiles] --> stub[stub of the world module]
  stub --> kernel[real kernel with jobs, render, environment, water]
  kernel --> playground[playground.ts<br/>views, boats, contact sheet]
  compare[compare-waves.ts<br/>graphics card against heightAt] --> playground
```

```bash
npm run -s shot -- page src/modules/engine/water/dev/index.html --query "view=quay,bridge,wake,wall&time=13" --size 1600x900 --timeout 300
```

Views and parameters are listed at the top of `playground.ts`. The report under `window.__shot.done` has draw calls, the milliseconds of one update and, with `check=1`, the largest difference between shader and `heightAt` in metres. In a normal browser (`npm run dev`, then open the page without `shot`) the boats sail.
