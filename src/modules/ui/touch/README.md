# touch — the game under two thumbs

Appears with the first touch, disappears with the first key. Everything goes through `input.inject('touch', ...)`, so no other module knows about it.

```mermaid
flowchart LR
  C["input.context, player.mode,<br/>combat, vehicle"] --> S["controls.ts<br/>situation() and its buttons"]
  S --> P[pads.ts<br/>places, fingers]
  F[fingers] --> P
  P --> M["motion.ts<br/>stick, wheel, tilt, view"]
  M -->|axes, actions| I["input.inject('touch', state)"]
  H[portrait.ts<br/>turn the phone] -.once.-> P
```

| File | Job |
| --- | --- |
| `controls.ts` | table of the buttons for eleven situations, thumb units, left-handed mirror (tested: no overlap at 667x375, 844x390, 1180x820, 390x844) |
| `motion.ts` | sums without DOM (tested) |
| `pads.ts` | everything on the glass |
| `icons.ts`, `touch.css`, `portrait.ts` | signs, look, hint for upright phones |

- **Stick**: appears where the thumb lands. Pushed over the rim the player runs until the stick comes back.
- **View**: drag anywhere else, also from a pressed button. The way of the finger is turned into stick positions that the input module turns back into exactly that angle; what is too fast for one frame follows in the next.
- **Steering**: wheel, arrows or tilt (`touchSteer`); more in `src/contracts/ext/touch.ts`. The settings app of the phone changes all of it.
- **Places**: the display keeps the upper corners (`ui` module), the interact prompt is its own button in the lower middle, the radar opens the map.
- A new button is one line in `BUTTONS`; the test says when it hides another one.

Debugging: F3, group *Touch*. Without the city: `src/modules/ui/phone/preview/preview.html?device=touch&as=car&steer=arrows&left`.
