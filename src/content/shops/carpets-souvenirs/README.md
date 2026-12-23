# carpets-souvenirs

Halıcı ve hediyelik (carpets and souvenirs). Covers: `shop.carpet`, `shop.carpet_store`, `shop.gift`, `shop.souvenir`, `shop.antiques`, `shop.art`, `shop.craft`, `shop.pottery`, `craft.pottery`, `craft.handicraft`, `shop.novelty_store`, `shop.outpost`, `shop.collector`, `tourism.gallery`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  D["icons.ts<br/>drawings of its own goods"] --> I
  P["props: souvenir-stand, lamp-stand"] --> M
  M -->|walk in| R[interior carpet-shop]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
