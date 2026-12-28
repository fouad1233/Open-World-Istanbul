# menus — start screen and pause menu

One screen class, two sets of entries. The start screen lies over the running city, the pause menu stops it.

```mermaid
flowchart LR
  R["kernel:ready"] --> S[start-menu.ts<br/>continue, new game]
  K["Escape / Start"] --> P[pause-menu.ts<br/>resume, skip, save, leave]
  S & P --> M[screen.ts<br/>list + stage]
  X["other modules<br/>menus.addPage(...)"] --> M
  M --> G[pages/<br/>status, settings, controls,<br/>cheats, credits]
  G --> C[(ctx.settings)] & I[input service] & H[cheats service] & L[docs/LICENSES.md]
  S -->|"game:started { fresh }"| E[missions, save...]
```

| File | Job |
| --- | --- |
| `index.ts` | the `menus` service, when which menu opens |
| `screen.ts` | list, stage, going in and back; narrow screens show one of the two |
| `rows.ts` | switch, choice, slider, action (heat test), "press again to confirm" |
| `settings-spec.ts` | all settings as data: add a line, get a control |
| `keys.ts` | which keys are shown, changing one, swapping rivals (tested) |
| `licences.ts` | reads the tables of `docs/LICENSES.md` for the credits: sources, artists of the music, authors of recordings under CC BY (tested) |

## Adding a page

```ts
// in `start`, so that the service exists
ctx.services.tryGet('menus')?.addPage({ id: 'map', bleed: true, title: { tr: 'Harita', en: 'Map' }, open(host) { host.append(canvas); return () => canvas.remove(); } });
```

A page with the id `map` is what the pause menu shows first; until then it shows the status page. `where: 'both'` puts a page on the start screen too.

- URL: `?play` skips the start screen, `?shot` too; `?menu=start|pause|settings|controls|...` opens one at once.
- The mouse moves the same focus as keys and gamepad, so there is always exactly one highlight.
- Seen cheats are kept in `localStorage` (`owi.cheats-seen`), not in a save: the player knows them, not the character.
- Debugging: scenes `start`, `pause`, `settings`, `controls`, `cheats`, `credits` of the preview page.
