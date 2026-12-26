# ui — screen layers, design system, menu stack

DOM and CSS over the canvas. Every other screen module mounts its own elements here and uses the same few classes.

```mermaid
flowchart LR
  subgraph layers["#ui, back to front"]
    W[world] --> H["hud: 6 docks"] --> P[prompt] --> M[menu] --> O[modal] --> L[loading] --> D[debug]
  end
  X[any module] -->|"mount(layer, el)"| layers
  X -->|"dock('top-right', el, order)"| H
  X -->|"write(el, { tr, en })"| T[text.ts<br/>language, key caps, money]
  X -->|"openMenu(id)"| S[menu-stack.ts] -->|first opens, last closes| G[pause, input context, pointer lock]
  Y[phone upright, full screen left] --> A[glass.ts] -->|openMenu upright| S
  K[keyboard, gamepad] --> F[focus-nav.ts + spatial.ts] -->|moves the focus| M & O
```

| File | Job |
| --- | --- |
| `ui-service.ts` | the `ui` service: layers, docks, texts, menus |
| `text.ts` | money, language choice, `{interact}` → key cap |
| `menu-stack.ts` | which menus are open, pause or not |
| `focus-nav.ts`, `spatial.ts` | arrows, WASD and D-pad move the focus in the topmost menu |
| `glass.ts` | phones: full screen sideways when a `data-fullscreen` button is tapped, the button back, the screen that waits while the phone is upright |
| `styles/` | tokens, layout, controls, icons; `glass.css` = every place on a phone held sideways |
| `preview/` | test page with fake services |

## Using it

```ts
const ui = ctx.services.get('ui');               // additions: @contracts/ext/ui.ts
const card = document.createElement('div');
card.className = 'ui-panel';
ui.write(card, { tr: 'Oturmak için {interact}', en: '{interact} to sit' });   // follows language and device
ui.dock('bottom-right', card, 50);               // never overlaps what others dock there
```

- **Menus**: mount the root in `menu` or `modal`, give it the class `ui-hit`, call `ui.openMenu(id, { pause })` and keep the handle.
  Use ordinary `<button>` and `<input type="range">`; keyboard, gamepad and touch then work. Listen for `ui:cancel` (Escape, B) to close.
  A control that wants left and right itself handles the event `ui:adjust` (`event.detail` = direction) and calls `preventDefault()`.
- **State for CSS** on `#ui`: `data-device="keyboard|gamepad|touch"`, `data-hud-hidden`, `data-menu-pause`.
- **Classes**: `ui-panel`, `ui-button`, `ui-key`, `ui-icon[data-icon]`, `ui-name` (wide bold), `ui-caps` (small capitals), `ui-number` (narrow, tabular),
  `ui-bare` (text directly on the picture), `ui-hit` (takes pointer events; everything else lets clicks through).
- **Tokens**: `--ui-ink`, `--ui-glass`, `--ui-text`, `--ui-soft`, `--ui-line`, `--ui-accent`, `--ui-danger`, `--ui-success`... in `styles/tokens.css`. Sizes in `em`.

**Phones** (`data-device=touch`, at most 480 px high): left radar and stick, then the buttons of `touch`; middle tasks, messages, radio above, subtitles and prompt below; right money and speed above, buttons below. `--ui-least` (13 px) goes into every small letter: `font-size: max(var(--ui-least), .8em)`; targets get 44 px by themselves. Use `dvh` and `env(safe-area-inset-*)`. Proof: `npm run -s play -- --phone --steps start,screens`.

Questions with answers are the `dialog` service, the interact prompt is drawn by `interaction`; both use the classes above.

Debugging: `?only=ui,hud,...` works without a world; the F3 panel has HUD and language switches under `ui`.
