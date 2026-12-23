# core

The foundation that knows nothing about the kind of game: starts modules, distributes events, reads data, does maths. No three.js in here.

```mermaid
flowchart TB
  main[src/main.ts] --> kernel
  subgraph core
    kernel[kernel<br/>order, loop, fault isolation]
    math[math<br/>random numbers, geography, spatial search]
    columns[columns<br/>binary column files]
    jobs[jobs<br/>definition of a worker task]
  end
  kernel --> modules[modules/*]
  math --> kit & modules
  columns --> kit[kit/world]
  jobs --> modules
```

| Folder | When to look |
| --- | --- |
| [`kernel`](kernel/README.md) | why a module did not start, in which order things run |
| [`math`](math/README.md) | seeded randomness, latitude and longitude, neighbour search |
| [`columns`](columns/README.md) | `.owt` / `.owc` files |
| [`jobs`](jobs/README.md) | taking work off the main thread |
