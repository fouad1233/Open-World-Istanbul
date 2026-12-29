# heat-test — when does this device get hot?

*Settings → Picture → Isı testi*. The game drives the player round a fixed route at eleven in the morning under a clear sky, for ten minutes, and writes down
every ten seconds how it runs. At the end a card says in three sentences what happened; its button copies the numbers as text. Nothing is sent anywhere.

```mermaid
flowchart LR
  M[menus<br/>settings page] -->|"services.heatTest.start()"| T[heat-test.ts<br/>one test from start to card]
  T --> R[ride.ts<br/>car, driver, route, hour, weather;<br/>gives everything back]
  R --> D[drivers · vehicles · environment]
  P[PACE<br/>target, Hz, battery, load] --> G
  V[render<br/>card, pixels, preset, heat] --> G[readings.ts<br/>pictures → rows of ten seconds]
  T --> G
  G --> S[story.ts<br/>verdict and three sentences] --> C[card.ts<br/>card, curve, copy]
  G --> W[report.ts<br/>text block] --> C
```

| File | Job |
| --- | --- |
| `heat-test.ts` | order of events, wake lock, what is read from the game |
| `ride.ts` | Beşiktaş, Ortaköy, shore, Eminönü, Sultanahmet, Taksim, Harbiye and round again (ten minutes reach about Eminönü); a car that is stuck or stands for 40 s goes on at the next stop |
| `readings.ts` | mean, slowest twentieth, card and processor per row (tested) |
| `story.ts` | first quarter = the cool device; three rows in a row must agree before something is called a change (tested) |
| `report.ts` | version, browser, system, chip, screen, settings, what the automatic quality has found (preset, scale, milliseconds at full speed), rows (tested) |
| `panel.ts`, `card.ts` | strip at the bottom while driving (the top belongs to radio and districts), result with curve |

- Time counts only while the window has the focus and the game does not wait. Escape, B and the button *Durdur* end the test; what was measured until then is shown.
- The player's own settings stay as they are: that is what the test is about. The governor works as in play, column `heat` shows its steps.
- Afterwards player, hour, weather and pace of the clock are as before. A vehicle the player sat in stays where it was.
- `cpu` is the processor time of the render module alone.
- Traffic and people are not the same in two runs, so compare rows of several minutes, not single ones.
- `gpu` in WebGL2 is mostly the time until a picture is done (line `api: … by waiting`): good for the trend, too long as a number.
- Debugging: `?play&heat=60` starts a test of one minute, F3 *heat test, one minute*, or `owi.services.get('heatTest').start(60)`. There are always 60 rows, at least 0.1 s each.
