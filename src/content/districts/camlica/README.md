# Çamlıca

The highest view of the city: the great mosque, the tower, pavilions on Büyük Çamlıca hill; villas and apartment blocks under tiled roofs.

```mermaid
flowchart LR
  J[district.json<br/>style, life, places] --> G[game]
  L[landmarks] --> G
  T[landmarks.test.ts] --> L
```

| File | Content |
| --- | --- |
| `district.json` | facades, colours, people, props, vehicles, beads, placement of the landmarks |
| `landmarks/` | one builder per landmark |

Sources: footprints, ground and headings from the compiled map (`landmark fit` and `near`); heights of mosque (72 m dome, 107.1 m and 90 m minarets) and tower (369 m) from encyclopaedic knowledge, not checked against photographs.
Known gaps: Küçük Çamlıca grove and the lodge mansions have no models of their own; the mosque is the imperial preset scaled, its real portals and terraces are simpler.
