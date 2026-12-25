# jobs — worker pool

Heavy work runs in web workers, short main-thread tasks run inside a frame budget; streaming never makes the picture stutter.

```mermaid
flowchart LR
  A[any module] -->|"run('module/name', input)"| Q[priority queue] --> P[pool.ts<br/>2-6 workers] --> W[worker.ts] --> J[jobs/*.ts files of the modules]
  A -->|"main(() => add to scene)"| M[main-queue.ts<br/>without a pause while the game loads,<br/>3 ms per frame while playing, 14 ms while paused] --> K[frame]
```

- Priorities: what the start waits for 140-200, essential layers of near tiles 95-100, their other layers 89-94, the middle ring 38-60, the rest below. Two workers have to do on a small machine, so a job that nobody waits for must not stand in front.
- With a `signal`, a waiting job is dropped as soon as its tile is no longer wanted.
- If a worker crashes, or works on one job for more than two minutes, a new one takes its place; only that one job fails. Waiting in the queue does not count.
- `?budget=20` changes the main-thread budget. The F3 panel shows the queue lengths.
