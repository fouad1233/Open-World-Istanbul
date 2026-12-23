# preview — every screen without a world

The real kernel, the real input module and the real screen modules run on fake services; the city is a painted canvas.

```mermaid
flowchart LR
  F[fakes.ts<br/>player, money, radio, cheats...] --> K[real Kernel] --> U[ui, hud, notifications,<br/>menus, loading, debug]
  S[scenes.ts<br/>foot, drive, boat, pause, travel...] -->|"sets values, sends events"| F & K
  C[scenery.ts<br/>day, dusk, night, snow] --> P[picture]
  U --> P
```

```bash
npm run -s shot -- page src/modules/ui/ui/preview/preview.html --query "scene=drive&lang=en&bg=night" --size 1280x720 -o shots/drive.png
```

In a browser: open the page with `npm run dev`, call `preview.scene('boat')`, `preview.language('en')`, `preview.device('gamepad')` in the console.
