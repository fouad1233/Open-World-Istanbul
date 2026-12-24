# dolmabahce/landmarks/parts

```mermaid
flowchart LR
  kit[kit/palace] --> palace[palace.ts<br/>storeys, porch] --> wings[selamlik, muayede, harem, harem-kanadi, veliaht, gates]
  kit --> quay[quay.ts<br/>wall, fence, water gates] --> q[rihtim-bati, rihtim-dogu]
  houses[kit/houses] --> ak[akaretler.ts<br/>one house, many plots] --> rows[akaretler, akaretler-alt]
  plots[plots.ts] --> rows
  line[wall-line.ts] --> wall[saray-duvari]
```

| File | Content |
| --- | --- |
| `palace.ts` | storeys of the main palace, the harem and the offices; pavilion with porch and stairs |
| `quay.ts` | marble quay with fence and water gates, any length |
| `akaretler.ts` | house of 1875 with cellar, three storeys, balcony, parapet; draws a whole row |
| `plots.ts` | position, size, heading and street height of the 46 houses |
| `wall-line.ts` | piers of the garden wall with the ground under them |
