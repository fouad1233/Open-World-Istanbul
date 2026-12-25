# content/activities — small things to do

One folder per activity, found by glob. `index.ts` exports an `ActivityDef` ([contract](../../contracts/ext/activities.ts)); the [`activities`](../../modules/gameplay/activities/README.md) module puts it into the city, offers it and runs `play`.

```mermaid
flowchart LR
  D["content/activities/id/index.ts<br/>places, setup, host, play(s)"] --> M[activities module]
  L[rules without a picture<br/>+ test] --> D
  M -->|"s.frame, s.keys, s.draw, s.pose, s.look, s.rhythm"| D
```

| Folder | |
| --- | --- |
| `tavla`, `okey`, `arm-wrestling` | at the table |
| `fishing`, `kite`, `binoculars`, `telescope`, `balloons` | outdoors |
| `football`, `basketball`, `jogging`, `bike-hire` | sport |
| `saz`, `halay` | rhythm on original music |
| `hamam`, `nargile`, `fortune`, `cats` | pleasure |
| `shoeshine`, `chestnuts`, `cook-off` | work |
| `lottery`, `horse-races` | luck, with game money only |

## A new activity

```ts
export default {
  id: 'spinning-top', title: { tr: 'Topaç', en: 'Spinning top' }, prompt: { tr: 'Topaç çevir', en: 'Spin the top' },
  hint: { tr: 'Tek satırda bütün ders.', en: 'The whole lesson in one line.' },
  mode: 'stage', places: [{ at: [41.0256, 28.9742], headingDeg: 120 }],
  async play(s) {
    s.pose('crouch');
    s.button({ tr: 'Çevir', en: 'Spin' });
    s.draw((f) => f.gauge(f.w / 2 - 100, 300, 200, 14, 0.5));
    while (!s.keys.hit('main')) await s.frame();
  },
} satisfies ActivityDef;
```

- `await` only what the session gives (`frame`, `wait`, `ask`, `rhythm`): it throws when the player leaves, and nothing has to be cleaned up.
- Money and randomness through `s`; records in `s.memory` (plain JSON, saved).
- Everything must work with the arrows plus one key, and with one finger. Test the rules, the module tests the leaving.
- `?activity=tavla` starts one at once.
