# cheats

Codes typed while playing. Recognises them, runs the packs of `src/content/cheats`, lends abilities the city does not have, and lists everything in the pause menu.

```mermaid
flowchart LR
  K[input.onLetter] --> T[typing.ts<br/>keeps panel keys away] --> M[matcher.ts<br/>longest match, 2 s]
  M --> C[cheats.ts<br/>the service: switches, groups, needs, counter]
  P[(src/content/cheats/*)] --> C
  D[console/<br/>page in the pause menu] --> C
  C -->|cheat:used| N[notifications, audio, menus]
  C --> B[bring/<br/>place for a vehicle]
  C --> W[powers/<br/>legs, cars, body]
  C --> S[show/<br/>rain of things, disco]
```

| File | Job |
| --- | --- |
| `matcher.ts` | letters in, codes out; pure |
| `typing.ts` | from the third letter on, keys that would open a panel or a car door are kept from the game if they continue a code; a panel the first letters opened is closed at the end |
| `cheats.ts` | `CheatService`; a cheat that throws `{ excuse }` is not counted and the player reads why |
| `words.ts` | texts for missing services, categories |

- The sound and the line on the screen come from the modules `audio` and `notifications`, which listen to `cheat:used`.
- Other modules ask `services.tryGet('cheats')?.active.has('YESILDALGA')`. Settings and `roads.signal` are changed by the packs and put back.
- The cheat book is in the pause menu after the first code, always with touch or a gamepad, and with the switch on the F3 panel (`settings.cheatConsole`).
- Debugging: F3, group *Cheats*: every code as a button, what is on, everything off. In the console of the browser nothing is needed: `ctx.services.get('cheats').run('GALATA')`.
