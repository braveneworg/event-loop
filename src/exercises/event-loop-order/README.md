# Event Loop Ordering Challenge

Fourteen puzzles about *when things run*. Each scenario in [`scenarios.ts`](./scenarios.ts)
schedules work using promises, `setTimeout`, `queueMicrotask`, `async`/`await`,
thenables, rejections, `process.nextTick`, `requestAnimationFrame`, and
`MessageChannel`. Your job: predict the **exact order** the `log(...)` calls
fire — before running anything.

There are two ways to play:

## The web app (recommended)

```
pnpm dev
```

Pick a scenario, click labels into your predicted order, and **Run & grade** —
the scenario executes live in your browser, which is the referee. Wrong
answers tell you where you diverged, never what actually ran. Solving a
scenario (or surrendering to the spoiler button) unlocks:

- a **queue visualizer** that steps through the run with the microtask,
  timer, rAF, and message queues laid out — including the promise reaction
  jobs and thenable-adoption jobs the engine normally hides;
- the **written solution** with the actual order.

Progress is saved in localStorage. Browser-only scenarios
(`requestAnimationFrame`, `MessageChannel`) appear here; the Node-only
`process.nextTick` scenario does not.

The visualizer is driven by a small spec-faithful simulator
([`sim/engine.ts`](./sim/engine.ts)); `sim/parity.test.ts` asserts its
simulated order matches real execution for every scenario it renders.

## The Node game

1. Read a scenario's `run` body in [`scenarios.ts`](./scenarios.ts). Trace it on
   paper; keep a literal FIFO list for the microtask queue and another for the
   macrotask (timer) queue.
2. Write your predicted order in [`predictions.ts`](./predictions.ts). The
   comment above each entry lists the labels alphabetized, for copy-pasting.
   Careful: it lists every `log(...)` call *in the code* — nothing guarantees
   each one actually runs.
3. Run `pnpm test` (or keep `pnpm test:watch` running).
   - **Skipped** = you haven't attempted it yet (empty array).
   - **Failed** = the feedback tells you *where* you went wrong and repeats a
     concept hint — it never reveals what actually ran.
   - **Passed** = you called it. On to the next one.

## Rules

- No `console.log`-ing the scenarios, no running snippets in a REPL. Paper and
  reasoning only — the tests are the referee.
- Work in order: the scenarios build on each other, and the boss fight (12)
  assumes you've internalized everything before it.

## When you're stuck

- The failure hint names the concept being tested — look it up, re-trace.
- `pnpm reveal:event-loop` prints every actual order. **Spoilers.**
- [`SOLUTIONS.md`](./SOLUTIONS.md) explains *why* each order is what it is.
  **Bigger spoilers.**

## A note on scenario 11

`process.nextTick` ordering relative to promise microtasks depends on the
calling context (CommonJS script vs. ESM/async context). This exercise runs
scenarios from an async context, and the plain-`node` reveal script and the
Vitest suite agree with each other — so there is exactly one right answer
here. Just know that a bare CommonJS script would order it differently;
SOLUTIONS.md has the full story.
