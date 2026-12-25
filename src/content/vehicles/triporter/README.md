# triporter — the three-wheeled cargo motorcycle

"Hamal Üçteker 150" (invented): motorcycle front, flat bed with drop sides over two driven wheels, loaded with crates of
oranges, tomatoes, lemons and apples, watermelons and prices on cardboard. Livery `bos` drives empty.

It is a `car` for the physics, so that it does not lean. The fork is part of the body and only the front wheel turns:
a `steering` node of a four-wheeler is rolled like a steering wheel.

```mermaid
flowchart LR
  F[front: wheel, fork, bar] --> D
  T[tractorHalf: frame, engine, saddle] --> D
  B[bed + rear wheel pair] --> D
  C[cargo.ts: crates, melons, prices] --> D[index.ts: VehicleDef]
```
