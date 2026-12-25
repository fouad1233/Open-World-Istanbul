# photo-mode — a camera for the player

P freezes the world. The camera leaves the shoulder, goes up to 45 m away, looks through walls nowhere, and judges what it sees.

```mermaid
flowchart LR
  K["P, phone app 'camera',<br/>photos.open()"] --> S[studio.ts<br/>one session]
  P[panel.ts<br/>viewfinder, sliders, fingers] <--> S
  S --> T[tripod.ts<br/>where the camera may be]
  S --> G[stage.ts<br/>clock, light, poses, who is hidden]
  S --> L[lens.ts<br/>depth of field]
  E[sight.ts<br/>landmarks, what hides them, sun] --> J[score.ts<br/>points and remarks] --> S
  S -->|finished picture| D[looks.ts<br/>filter] --> F[frames.ts<br/>border, caption] --> A[(album.ts<br/>IndexedDB)]
  J -->|"50 points"| C["collectible:found, 250 ₺"]
```

| File | Job |
| --- | --- |
| `studio.ts` | camera, order of things in a frame, taking the picture |
| `panel.ts`, `dom.ts` | six tabs, drag, pinch, wheel, move pad, print with the marks |
| `score.ts` | subject 45, composition 25, light 20, bonus 10 (tested) |
| `sight.ts` | projects every landmark, seven rays each: colliders near by, hills everywhere |
| `lens.ts` | 40 pictures from different points of the opening, laid over each other |
| `looks.ts` | colour matrix, curves, corners, grain; the SVG filter of the live picture has the same numbers (tested) |
| `frames.ts` | borders, painted by one function for viewfinder and file |
| `stage.ts` | changes the world and puts everything back |
| `tripod.ts` | reach, ground, walls (tested) |
| `poses.ts` | poses of the player |

## Good to know

- **Time.** The kernel does not call most modules while the game is paused. When hour, weather or pose change, `stage` lets a few frames pass with a clock that runs 10,000 times slower.
- **Depth of field** needs nothing from the renderer: with a closed lens a picture takes one frame, with an open one 40. The ring around the shutter shows how far it is. Nothing moves meanwhile.
- **Finished pictures** may only be read in the `render` hook after the render module (`order` 130): later the browser has thrown them away.
- `photos.best` is saved with the game, the pictures are not: they belong to the browser. At most 150 are kept.
- Houses further away than the loaded colliders do not count as obstacles; a landmark behind them is then taken for visible.

Debugging: F3, group *Photo*. `owi.services.get('photos').studio` in the console has camera, stage and verdict.
