# notifications — lines, boxes, banners

```mermaid
flowchart LR
  A["ui:toast"] --> T[toasts<br/>3 at a time, lower left]
  B["ui:help"] --> H[help box<br/>1, newest wins, upper left]
  C["ui:title<br/>mission:ended, cheat:used,<br/>player:died"] --> M[messages.ts<br/>words] --> N[banner<br/>1 at a time, middle]
  D["collectible:found"] --> M --> T
  T & H & N --- Q[queue.ts<br/>order, time, repeats] --- W[draw.ts + css]
```

| File | Job |
| --- | --- |
| `queue.ts` | how many at once, how long, equal messages count up (`×2`) |
| `messages.ts` | the wording for game events |
| `draw.ts` | builds and removes the elements |

- Times stand still while the game is paused: the module does not run then.
- Icons: names from `ui/styles/icons.css` or a short text. Help texts may contain `{interact}` and other action ids, shown as key caps.
- Banner titles `district` and `vehicle` belong to the `hud` module.
- Toasts and help boxes chime (`ui.notify`); missions, cheats and finds get their sound from the audio module, which listens to the same events.
- Debugging: scenes `foot`, `passed`, `failed`, `died`, `cheat` of the preview page.
