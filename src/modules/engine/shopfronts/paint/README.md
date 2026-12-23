# paint — pictures of the shop windows

```mermaid
flowchart LR
  B[brush.ts<br/>canvas helpers] --> G[goods.ts<br/>loaves, shoes, carpets, bottles ...] --> T[themes.ts<br/>26 windows + cards] --> A[(texture array)]
```

Every layer holds two pictures: above the back wall of the shop, below what stands in the window on a transparent ground. Layer 0 carries the
opening-hours cards, AÇIK / KAPALI and the posters. All of it is drawn by code when the game starts.
