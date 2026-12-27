# hud — what the player sees while playing

Small parts in the corners. A part asks its service every frame, writes to the page only when the shown value changed, and folds away when nothing happens.

```mermaid
flowchart LR
  S["services (all optional)<br/>player, economy, wanted, combat,<br/>vehicles, radio, roads"] -->|read| P
  E["events<br/>world:district, ui:objective,<br/>ui:subtitle, player:damaged..."] --> P
  subgraph P[parts]
    V[vitals.ts<br/>health, armour, stamina, simit]
    C[corner.ts<br/>stars, money, weapon]
    D[drive.ts<br/>speed, gear, altitude]
    N[cards.ts<br/>district, vehicle, street plate, radio]
    L[lines.ts<br/>objective, subtitles]
    M[centre.ts<br/>damage direction, crosshair]
  end
  P -->|ui.dock| U[ui module]
  R[map module] -->|"services.tryGet('hud')?.radar"| X[radar box above the vitals]
```

| File | Job |
| --- | --- |
| `index.ts` | builds the parts, setting `hud`: auto, always, off |
| `part.ts` | what a part gets and must do, `Fader` |
| `numbers.ts` | count-up, bearing on the screen, units (tested) |
| `names.ts` | vehicle classes and city sides in both languages |

- **Hunger** is a simit: it gets eaten clockwise as the player gets hungry.
- **Street names** appear on the blue enamel plate; a name must be the nearest street twice in a row (0.6 s apart).
- `ui:title` with the style `district` or `vehicle` is shown here, all other styles by `notifications`.
- A jump of more than 60 m in one picture is a teleport: district card and street plate go at once and the new district is announced.
- `ui:objective` (`@contracts/ext/hud.ts`) sets the task line, `{ text: null }` removes it.
- The interact prompt is not here: the `interaction` module draws it in the dock `bottom`, below the subtitles.
- Debugging: scenes `foot`, `drive`, `boat`, `plane`, `hurt` of `src/modules/ui/ui/preview`.
