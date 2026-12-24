# dolmabahce/landmarks

```mermaid
flowchart LR
  parts[parts/palace.ts] --> selamlik[dolmabahce-selamlik] & muayede[dolmabahce-muayede] & harem[dolmabahce-harem] & kanat[dolmabahce-harem-kanadi] & veliaht[veliaht-dairesi] & hassa[hazine-i-hassa] & mef[mefrusat-dairesi]
  quay[parts/quay.ts] --> rb[rihtim-bati] & rd[rihtim-dogu]
  row[parts/akaretler.ts + plots.ts] --> a1[akaretler] & a2[akaretler-alt]
  line[parts/wall-line.ts] --> wall[saray-duvari]
  kits[kit palace, ottoman, stadium, bridges] --> gates[hazine-kapisi, saltanat-kapi] & camii[dolmabahce-camii, dolmabahce-saat-kulesi] & stadi[dolmabahce-stadi] & tunel[dolmabahce-tuneli] & bahce[has-bahce]
```

The palace is five models that touch each other, so far wings drop to a lower level of detail. The quay is two models with the terrain patches that cut the sea bed vertically.
Akaretler is one house design set on 46 measured plots; each house stands at the height of the street in front of its door.
