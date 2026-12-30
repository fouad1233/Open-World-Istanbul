# save — saved games and statistics

Every module saves its own section; removing a module never breaks a save, and what nobody claims is kept for the day the module comes back.

```mermaid
flowchart LR
  M["modules<br/>save.section(id, { save, load })"] <--> S[saves.ts<br/>collect, hand out, slots]
  P[sections.ts<br/>player, time and weather] --> S
  T[statistics/<br/>distances, counters] --> S
  A[autosave.ts<br/>calm? worth it?] --> S
  S --> F[save-file.ts<br/>checksum, version, migrations] --> D[(store.ts<br/>IndexedDB)]
  D --- B[("slot~<br/>the save before")]
  S <--> V[saves-page.ts<br/>slots, export, import]
  T --> G[statistics page<br/>pause menu]
```

| File | Job |
| --- | --- |
| `save-file.ts` | text with checksum; `MIGRATIONS` only ever grows: entry 0 turns version 1 into 2 |
| `store.ts` | IndexedDB; `localStorage` in the program without a browser, which has no other; memory when the browser refuses |
| `saves.ts` | the service; one job at a time |
| `autosave.ts` | every 4 minutes, sooner after buying, sleeping and jobs; only when calm |
| `sections.ts` | place, health, look; hour, date, weather |
| `saves-page.ts` | the page with the slots |
| [`statistics/`](statistics/README.md) | what the player did, and the page that shows it |

```ts
// in `start`; `load` may return a promise
ctx.services.tryGet('save')?.section('garage', { save: () => cars, load: (data) => restore(data) });
ctx.services.tryGet('save')?.requestAutosave?.('sleep');
ctx.services.tryGet('save')?.statistics?.add('fish-caught');
```

- `load` gets whatever an old or foreign file holds: check it. A section that throws is logged and does not stop the others.
- Slots: `auto`, `1`, `2`, `3`. `save()` writes to the slot last chosen or loaded, otherwise to `auto`. `load()` takes the newest.
- A section id belongs to the first who asks for it; `player`, `world` and `statistics` are taken by this module.
- A damaged save falls back to the one before it (`slot~`); if both are broken, `load` says false and the game goes on as it is.
- Inside a room the place in front of the door is saved, in the air the ground below.
- Not saved while a job runs, police are after the player or something has just hurt them.
- `?shot` never writes. Debugging: F3, group `save`; the data is in DevTools → Application → IndexedDB → `open-world-istanbul`.
