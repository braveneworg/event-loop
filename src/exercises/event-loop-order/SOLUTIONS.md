# Solutions — SPOILERS

Every order below was captured from an actual run (`pnpm reveal:event-loop`),
not derived from theory. Read a section only after you've fought with the
scenario.

The mental model used throughout:

- **Run to completion.** The current synchronous code always finishes first.
  Nothing scheduled can interrupt it.
- **Microtask queue** (promise reactions + `queueMicrotask`): one FIFO queue,
  drained *completely* — including entries added mid-drain — after the current
  script and after *every* macrotask callback.
- **Macrotask queue** (`setTimeout` etc.): one callback per turn, with a full
  microtask drain after each.
- **A `.then` link costs one tick.** A reaction is enqueued when its promise
  settles, runs one drain-step later, and only then settles the *next* promise
  in the chain.

## 01 — The classic four

```
script start → script end → promise → timeout
```

Sync code first (`script start`, `script end`). Then the microtask (`promise`)
beats the macrotask (`timeout`), always — even though `setTimeout` was
*scheduled* first. Scheduling order only breaks ties within the same queue.

## 02 — Executors are eager

```
before → executor → after → then → microtask
```

Two lessons. The `Promise` constructor runs its executor **synchronously** —
`executor` logs between `before` and `after`. And because `resolve()` already
ran, the promise is settled when `.then` attaches, so its reaction is enqueued
*at attach time* — one line before `queueMicrotask` enqueues its callback.
FIFO: `then` beats `microtask`.

## 03 — One queue, two APIs

```
sync → microtask 1 → then 1 → microtask 2 → then 2
```

`queueMicrotask` callbacks and promise reactions share **one** microtask
queue. They run in exactly the order they were enqueued. No API wins; position
wins.

## 04 — Chains take turns

```
sync → a1 → b1 → a2 → b2 → a3 → b3
```

A chain does not run to completion. `a1` runs, and only *then* is the next
link's reaction enqueued — behind `b1`, which was already waiting. The two
chains ping-pong, one tick per link.

## 05 — await is just .then

```
first: before await → second: before await → script end
→ first: after await → second: after await → then
```

An async function runs **synchronously until its first `await`** — both
"before await" logs happen during the sync phase, before `script end`.
`await undefined` wraps the value in an already-settled promise, so each
continuation is enqueued immediately at the await point: `first`'s
continuation, then `second`'s, then the `.then` (attached later in the
script). Pure FIFO from there.

## 06 — The two-tick tax

```
a1 → b1 → b2 → b3 → a2 → b4 → b5
```

The famous one. Returning `Promise.resolve('a2')` from a `.then` makes the
outer promise **adopt** the inner one, and adoption costs **two extra ticks**:

1. one tick for the job that calls the returned promise's `.then` to subscribe
   to it (`PromiseResolveThenableJob`),
2. one tick for the resulting reaction to actually run.

So `a2` doesn't follow `a1` — it lands three ticks later (one normal link tick
plus the two-tick tax), exactly between `b3` and `b4`.

## 07 — Rejections ride the same rails

```
sync → resolve 1 → reject: catch → resolve 2 → reject: finally → resolve 3
```

`reject: then` **never runs** — a rejected promise skips fulfillment handlers.
But the skipped `.then` link is not free: a pass-through reaction still runs
(tick 1, silently, before `resolve 1`'s job which was enqueued after it), and
only then is the `.catch` reaction enqueued. That's why `reject: catch` lands
after `resolve 1`, and `reject: finally` one tick after that.

## 08 — Duck-typed promises

```
sync → thenable: then called → chain 1 → thenable: resolved → chain 2 → chain 3
```

`Promise.resolve(thenable)` does **not** call `thenable.then` synchronously.
It enqueues a job to do it — that job runs first in the drain (it was enqueued
a line before the chain's first reaction) and logs `thenable: then called`.
The `resolve(...)` call inside settles the promise, but the value handler it
enqueues now sits *behind* `chain 1`, which was already waiting — and ahead of
`chain 2`, which doesn't exist yet. Net effect: a thenable costs one extra
tick compared to a plain value.

## 09 — Draining between timers

```
sync → promise → timeout 1 → timeout 1: microtask → timeout 2
```

The key: microtasks are drained after **every macrotask callback**, not once
per turn. The microtask queued inside `timeout 1` runs *before* `timeout 2`,
even though `timeout 2` was scheduled long before that microtask existed.

## 10 — Nesting all the way down

```
sync → microtask: first → timeout: outer → microtask: outer
→ microtask: inner → timeout: inner
```

Two asymmetric rules. A microtask queued *from* a microtask joins the **same
drain** — `microtask: inner` runs immediately after `microtask: outer`, still
before any timer. A timeout scheduled *from* a timeout waits for a **later
turn** — `timeout: inner` runs last.

## 11 — Node's jump-the-queue lane

```
sync → promise → microtask → nextTick → nextTick: nested → timeout
```

The trick scenario. Folklore says `process.nextTick` beats promises — and in a
bare CommonJS script it does, because Node drains the nextTick queue *before*
the microtask queue between macrotasks. But this scenario is called from an
**async (ESM) context**: the microtask drain is already in progress, so newly
enqueued microtasks (`promise`, `microtask`) keep running as part of the
current drain. The nextTick queue gets its shot when the drain hands control
back — still before any timer, and nested ticks (`nextTick: nested`) drain
with it. Same code in a CJS script would print `nextTick` lines first. Context
matters.

## 12 — Everything everywhere all at once

```
async: start → executor → script end → then 1 → async: after thenable
→ then 1: microtask → then 2 → async: end → timeout 1
→ timeout 1: microtask → timeout 2
```

Sync phase: `main()` runs to its first `await` (`async: start`), the executor
runs eagerly (`executor`), `script end` closes the script. Two timers are
parked.

The awaited **thenable** costs two ticks (job to call its `then`, then the
continuation), so `async: after thenable` lands *behind* `then 1`, which only
cost one. The drain then interleaves: `then 1` enqueued `then 1: microtask`
and `then 2`; the continuation's `await undefined` costs one more tick, so
`async: end` closes the drain.

Only then do the timers run, each followed by its own microtask drain —
`timeout 1: microtask` before `timeout 2`, as scenario 09 taught.

## 13 — Frames have a guest list (web only)

```
sync → microtask → raf a → raf a: microtask → raf b → next frame
```

`requestAnimationFrame` callbacks are batched: every callback registered
before a frame runs in that frame, in registration order. A frame is still a
macrotask-like slot, so the script and all pending microtasks finish first —
and the microtask queue drains after **each** rAF callback, which is why
`raf a: microtask` beats `raf b`. A rAF registered *during* a frame
(`next frame`) waits for the next one, exactly like nested timeouts wait for
the next turn.

## 14 — Ping-pong with a port (web only)

```
sync → promise → message 1 → message 1: microtask → message 2
```

A posted message is delivered as a macrotask: it queues behind the running
script and loses to every pending microtask (`promise`). Each delivery is its
own task with a full microtask drain after it — `message 1: microtask` runs
before `message 2` arrives, even though the second `postMessage` happened
before that microtask was queued. Scenario 09's rule, wearing a different
task source.
