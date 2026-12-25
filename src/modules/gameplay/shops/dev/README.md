# shops/dev

The panel without a world; not part of the game.

```mermaid
flowchart LR
  F[fakes: player, vehicles, hour] --> K[real Kernel with ui, input,<br/>economy, inventory, shops] --> P[preview.html] --> S[sheet.html<br/>many panels in one picture]
```

```bash
npm run -s shot -- page src/modules/gameplay/shops/dev/preview.html --query "shop=carpets-souvenirs&haggle=1o" --size 1280x720 -o shots/haggle.png
npm run -s shot -- page src/modules/gameplay/shops/dev/sheet.html --query "wide=simit-cart;meyhane&tall=bakery;barber:choose=9" --size 2570x1600 -o shots/panels.png
```

`haggle=1o`: H, then the keys 1 (tea) and o (offer). `choose=4`, `buy=1`, `money=500`, `lang=en`, `n=3` (another shop of the kind).
