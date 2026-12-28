# interaction — the interact key, useful spots, dialogs

Three services that other modules use to put things into the player's hand: `interaction`, `spots`, `dialog`.

```mermaid
flowchart LR
  M[shops, doors, seats, items] -->|"interaction.add(item)"| I[interactables.ts<br/>who is near?] --> G[(point-grid.ts<br/>4 m cells)]
  P[player, camera] -->|position, view| C[choose.ts<br/>reach, priority, direction]
  I --> C --> U[use-press.ts<br/>tap or hold] -->|"item.use(ctx)"| M
  C --> V[prompt-view.ts + marker.ts]
  B[benches, bins, ferries] -->|"spots.add([...])"| S[spot-registry.ts<br/>near, claim, place] --> G
  X[missions, taxi, people] -->|"dialog.ask({...})"| Q[dialog-queue.ts] --> D[dialog-view.ts]
```

| File | Job |
| --- | --- |
| `choose.ts` | the best thing in reach: priority first, then distance and view direction; the current choice has a small lead so that nothing flickers |
| `interactables.ts` | all interactables; follows positions that change by themselves |
| `use-press.ts` | tap and hold; a press counts only for the thing it began on |
| `prompt-view.ts` | the prompt, which is a button on touch screens |
| `marker.ts` | small ring on the thing the prompt talks about |
| `spot-registry.ts` | seats, bins, counters; reservations; spots that ride on a ferry |
| `dialog-queue.ts`, `dialog-view.ts` | one question at a time with up to six answers |

## Using it

```ts
const off = interaction.add({ id: 'simit-cart', position, radius: 1.6, facing: true, prompt: { tr: 'Simit al (15 ₺)', en: 'Buy a simit (₺15)' }, use: () => buy() });
```

- Reach is horizontal; the thing may lie from 1.5 m below to 2.5 m above the feet. `position` may be a live object that moves.
- `key: 'enter-exit'`: the prompt shows (and on a touch screen presses) another key, which the owner of the thing handles by itself.
- Seated or driving players get no offers unless the item lists the mode: `modes: ['activity']`, `['vehicle']`.
- While the promise of `use` is open the thing is not offered again. `hold: 0.8` asks for a held key.
- `spots.place(spot, out)` gives the position in the world now, also on a moving deck. Claims of the dead and the despawned end by themselves.
- Dialog: 1–6, arrows, WASD, Enter, E, gamepad, mouse, tap; Escape or B = -1. A question asked right after an answer comes before the waiting ones.

Debugging: F3, group `Interaction`: number of things and spots, current choice, search time (5000 things: about 0.02 ms with 500 of them around the player).
