# Coats

A coat is a function that gets a place on the standing animal and answers with a colour and a roughness.

```mermaid
flowchart LR
  P[paint.ts<br/>pixel → place on the body] --> C[cats.ts · dogs.ts · birds.ts]
  B[brush.ts<br/>noise, strands, eyes] --> C
  C --> T[(256 x 256 picture per coat, alpha = roughness)]
```

The dark ring and the lid under every eye are painted, so an eye that shuts leaves a closed eye behind.
