# electronics

Elektronik ve telefoncu (electronics and phones). Covers: `shop.mobile_phone`, `shop.mobile_phone_accessories`, `shop.electronics`, `shop.computer`, `shop.telecommunication`, `shop.hifi`, `shop.radiotechnics`, `shop.photo`, `shop.video_games`, `craft.electronics_repair`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  D["icons.ts<br/>drawings of its own goods"] --> I
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
