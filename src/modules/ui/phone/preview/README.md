# preview — phone and touch controls without the city

```mermaid
flowchart LR
  Q["?app=taxi&hour=19&as=car&device=touch&left&steer=arrows&lang=en"] --> P[preview.ts]
  F[invented services] --> P
  P --> K["Kernel with the real modules<br/>input, ui, hud, touch, phone"]
```

`npm run -s shot -- page src/modules/ui/phone/preview/preview.html --query "app=bank" --size 700x720 -o /tmp/bank.png`
