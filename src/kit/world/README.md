# kit/world — karo verisi

Harita dosyalarını oyunun kullandığı hâle getirir. Biçim: [`docs/world-format.md`](../../../docs/world-format.md)

```mermaid
flowchart LR
  B[(.owt)] --> D[decode-tile.ts] --> P[zones.ts: arazi düzeltmesi] --> C[temizleme bölgeleri] --> T[TileData]
  S[TileSource<br/>işçiye kopyalanabilir] --> O["openTile(source)"] --> B
  T --> H["heights.ts: sampleHeight, nodeNormal, gridIndices"]
  F[(far.owc)] --> FD[decode-far.ts] --> U[FarData]
```

- **İşçide:** `const tile = await openTile(input.source)`; sonuç önbelleklidir, salt okunur say.
- **Yükseklik:** 4 m hücre güneybatı–kuzeydoğu köşegeninden bölünür. Çizim (`gridIndices`), `sampleHeight` ve Rapier aynı üçgenleri kullanır; test üçünü karşılaştırır.
- **Tablolar:** `GROUND`, `BUILDING_KINDS`, `EDGE`... sıraları dosya biçiminin parçasıdır, yalnız sona eklenir.
- `centre`, `pickPolygons`: çokgen kümeleri üzerinde küçük işler.
