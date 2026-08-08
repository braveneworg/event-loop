/**
 * Spoiler content for the web app: per-scenario explanations of WHY the
 * actual order is what it is. Shown only behind an explicit reveal gate.
 * SOLUTIONS.md holds the long-form companion for the Node challenge.
 */
import type { ScenarioId } from './scenarios.ts';

export const solutions: Record<ScenarioId, string> = {
  '01-sync-then-timeout':
    'Synchronous code always runs to completion first, so the two script logs lead. ' +
    'Then the microtask (the promise reaction) beats the macrotask (the timeout) — always — ' +
    'even though setTimeout was scheduled first. Scheduling order only breaks ties within the same queue.',

  '02-promise-executor':
    'Two lessons. The Promise constructor runs its executor synchronously, so it logs between ' +
    "'before' and 'after'. And because resolve() already ran, the promise is settled when .then " +
    'attaches — the reaction is enqueued at attach time, one line before queueMicrotask enqueues ' +
    "its callback. FIFO: 'then' beats 'microtask'.",

  '03-microtask-fifo':
    'queueMicrotask callbacks and promise reactions share ONE microtask queue. They run in ' +
    'exactly the order they were enqueued. No API wins; position wins.',

  '04-two-chains':
    "A chain does not run to completion. 'a1' runs, and only then is the next link's reaction " +
    "enqueued — behind 'b1', which was already waiting. The two chains ping-pong, one tick per link.",

  '05-async-await':
    'An async function runs synchronously until its first await — both "before await" logs happen ' +
    "during the sync phase, before 'script end'. `await undefined` wraps the value in an " +
    'already-settled promise, so each continuation is enqueued immediately at the await point: ' +
    "first's continuation, then second's, then the .then attached later in the script. Pure FIFO from there.",

  '06-return-promise':
    "The famous one. Returning Promise.resolve('a2') from a .then makes the outer promise ADOPT " +
    'the inner one, and adoption costs two extra ticks: one for the job that subscribes to the ' +
    "returned promise, one for the resulting reaction. So 'a2' doesn't follow 'a1' — it lands " +
    "three ticks later (one normal link tick plus the two-tick tax), exactly between 'b3' and 'b4'.",

  '07-reject-catch-finally':
    "'reject: then' never runs — a rejected promise skips fulfillment handlers. But the skipped " +
    '.then link is not free: a pass-through reaction still runs (silently, one tick), and only ' +
    "then is the .catch reaction enqueued. That's why 'reject: catch' lands after 'resolve 1', " +
    "and 'reject: finally' one tick after that.",

  '08-thenable':
    'Promise.resolve(thenable) does NOT call thenable.then synchronously. It queues a job to do ' +
    "it — that job runs first in the drain and logs 'thenable: then called'. The resolve() call " +
    "inside settles the promise, but the value handler it enqueues now sits behind 'chain 1', " +
    "which was already waiting — and ahead of 'chain 2', which doesn't exist yet. Net effect: a " +
    'thenable costs one extra tick compared to a plain value.',

  '09-timeout-microtask-interleave':
    'Microtasks are drained after EVERY macrotask callback, not once per event loop turn. The ' +
    "microtask queued inside 'timeout 1' runs before 'timeout 2', even though 'timeout 2' was " +
    'scheduled long before that microtask existed.',

  '10-nested-scheduling':
    'Two asymmetric rules. A microtask queued from a microtask joins the SAME drain — ' +
    "'microtask: inner' runs immediately after 'microtask: outer', still before any timer. A " +
    "timeout scheduled from a timeout waits for a LATER turn — 'timeout: inner' runs last.",

  '11-node-next-tick':
    'The trick scenario. Folklore says process.nextTick beats promises — and in a bare CommonJS ' +
    'script it does. But this scenario is called from an async (ESM) context: the microtask drain ' +
    "is already in progress, so newly enqueued microtasks ('promise', 'microtask') keep running " +
    'as part of the current drain. The nextTick queue gets its shot when the drain hands control ' +
    'back — still before any timer, and nested ticks drain with it. Context matters.',

  '12-boss-fight':
    "Sync phase: main() runs to its first await ('async: start'), the executor runs eagerly, " +
    "'script end' closes the script; two timers are parked. The awaited THENABLE costs two ticks " +
    "(a job to call its then, then the continuation), so 'async: after thenable' lands behind " +
    "'then 1', which only cost one. The drain then interleaves: 'then 1' enqueued its microtask " +
    "and 'then 2'; the continuation's `await undefined` costs one more tick, so 'async: end' " +
    'closes the drain. Only then do the timers run, each followed by its own microtask drain.',

  '13-animation-frames':
    'requestAnimationFrame callbacks are batched: every callback registered before a frame runs ' +
    'in that frame, in registration order, with a full microtask drain after each — so ' +
    "'raf a: microtask' beats 'raf b'. A rAF registered during a frame ('next frame') waits for " +
    'the next one. And all of it happens after the script and its microtasks: frames are ' +
    'macrotask-like slots on the rendering schedule.',

  '14-message-channel':
    'A posted message is delivered as a macrotask: it waits for the script and every pending ' +
    "microtask ('promise' first). Each delivery is its own task with a full microtask drain " +
    "after it — 'message 1: microtask' runs before 'message 2' arrives, even though the second " +
    'postMessage happened before that microtask was queued.',
};
