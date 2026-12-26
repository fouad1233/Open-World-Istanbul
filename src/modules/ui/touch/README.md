# touch — the game under two thumbs

On a phone it is there from the start, elsewhere from the first touch; the first key hides it. Everything goes through `input.inject('touch', ...)`, so no other module knows about it.

```mermaid
flowchart LR
  C["input.context, player.mode,<br/>combat, vehicle"] --> S["controls.ts<br/>situation() and its buttons"]
  S --> P[pads.ts<br/>places, fingers]
  F[fingers] --> P
  P --> M["motion.ts<br/>stick, wheel, tilt, view"]
  M -->|axes, actions| I["input.inject('touch', state)"]
  P -->|"view, radians"| T["input.turn(x, y)"]
  H[portrait.ts<br/>turn the phone] -.once.-> P
```

| File | Job |
| --- | --- |
| `controls.ts` | table of the buttons for eleven situations, thumb units, left-handed mirror (tested: at least 52 px large and 7.5 px apart at 780x360, 780x300, 667x375, 844x390, 1180x820; upright a little closer) |
| `motion.ts` | sums without DOM (tested) |
| `pads.ts` | everything on the glass |
| `icons.ts`, `touch.css`, `portrait.ts` | signs, look, hint for upright phones |

- **Stick**: appears where the thumb lands. Pushed over the rim the player runs until the stick comes back.
- **View**: drag anywhere else, with as many fingers as you like, also from a pressed button. `input.turn` turns by exactly that angle; half as much while aiming.
- **Fingers**: every finger is bound to what it touched first. Buttons live in a pool by id, so a finger keeps its button when the situation or the size of the window changes; on foot, armed, swimming and falling the stick stays too. `blur`, `pagehide` and a hidden page lift everything.
- **Pedals**: soft at the lower end, full from the middle; a thumb may slide from one to the other. Axis buttons rise in a sixth of a second and fall faster.
- **Steering**: wheel, arrows or tilt (`touchSteer`); more in `src/contracts/ext/touch.ts`. On the wheel a thumb that moves to the right turns right wherever it lies; at the sides of the rim up and down count too. The car itself steers less at speed (`cars` module). The settings app of the phone changes all of it.
- **Places**: the display keeps the upper corners (`ui` module), the interact prompt is its own button in the lower middle, the radar opens the map.
- A new button is one line in `BUTTONS`; the test says when it hides another one.

- The names on the buttons stand a second time in `engine/input/labels.ts`, for texts like `{jump}`.

Debugging: F3, group *Touch*. The whole game with real fingers: `npm run -s play -- --phone --steps start,touch` (`tools/qa/play/touch.mjs`). Without the city: `src/modules/ui/phone/preview/preview.html?device=touch&as=car&steer=arrows&left`.
