# tools/qa/life — a day in the city, played with real keys

```mermaid
flowchart LR
  life[../life.mjs<br/>start, one line per step] --> P[player.mjs<br/>prompt, answers, what was said] --> S[../play/session.mjs<br/>keys, game time, pictures]
  life --> street[street.mjs<br/>bench, simit, gulls, tea, litter, cat] & home[home.mjs<br/>door, oven, table, water, bed, rubbish] & rooms[rooms.mjs<br/>shops, public rooms, radio, save]
  street & home & rooms --> P
```

```bash
npm run -s life                                          # everything, about ten minutes on a free machine
npm run -s life -- --steps start,home -o /tmp/life       # a group, or single steps
npm run -s life -- --steps start --stay 180 -o /tmp/x    # stays open; `echo oven,bed > /tmp/x.next` plays more, read fresh from the disk
```

| File | Steps |
| --- | --- |
| `street.mjs` | `bench`, `simit`, `poor` (too little money), `gulls`, `tea`, `litter`, `cat` |
| `home.mjs` | `door`, `lights`, `oven` (raw, ready, burnt), `table`, `water`, `evening` (television, radio, cat), `bed`, `rubbish` |
| `rooms.mjs` | `shop`, `tour` (every public room), `radio`, `resume` (save, reload the page, continue) |

- Every line shows the Turkish words the player read: read them as a player would.
- `g.use('oven')` presses the key only when the prompt is about the right thing; a wrong prompt fails the step.
- `g.run` is game time only and fast. `g.live` lets the timers of the browser run along: fades, sleep, dialogs and water need it.
- `resume` loads the page again, so it goes last.
