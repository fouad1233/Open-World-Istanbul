# litter/throwing

```mermaid
flowchart LR
  input[reload down] --> thrower.ts -->|launch or lob| ballistics.ts -->|points| arc-view.ts
  thrower.ts -->|let go| items[WorldItems.put + watch]
  thrower.ts --> throw-button.ts
```

| File | Purpose |
| --- | --- |
| `thrower.ts` | what flies, aiming with the camera, what happens on the way (bin, gull, street) |
| `ballistics.ts` | pure: arc, start speed for a view direction, lob into a target, where it ends |
| `arc-view.ts` | dots and landing ring |
| `throw-button.ts` | reminder line; on touch screens the button itself |

A short tap drops the thing at the feet. Aim or cancel puts it back. On a gamepad `reload` and `interact` share a button: something in reach wins.
