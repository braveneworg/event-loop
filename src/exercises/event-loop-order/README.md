# Event Loop Ordering Challenge

Twelve puzzles about *when things run*. Each scenario in [`scenarios.ts`](./scenarios.ts)
schedules work using promises, `setTimeout`, `queueMicrotask`, `async`/`await`,
thenables, rejections, and `process.nextTick`. Your job: predict the **exact
order** the `log(...)` calls fire — before running anything.

## How to play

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
