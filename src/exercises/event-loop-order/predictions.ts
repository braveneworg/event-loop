/**
 * YOUR ANSWERS GO HERE.
 *
 * For each scenario in `scenarios.ts`, fill in the labels in the exact order
 * you think they are logged. An empty array means "not attempted yet" and the
 * test for that scenario is skipped.
 *
 * The comment above each entry lists the labels appearing in that scenario's
 * code, ALPHABETIZED so it spoils nothing. Copy-paste from it — but beware:
 * it lists every `log(...)` call in the code, and nothing guarantees that
 * every one of them actually runs.
 *
 * Check yourself with `pnpm test`. Stuck? `pnpm reveal:event-loop` prints the
 * real orders, and SOLUTIONS.md explains them.
 */
import type { NodeScenarioId } from './scenarios.ts';

export const predictions: Record<NodeScenarioId, string[]> = {
  // 'promise' | 'script end' | 'script start' | 'timeout'
  '01-sync-then-timeout': [],

  // 'after' | 'before' | 'executor' | 'microtask' | 'then'
  '02-promise-executor': [],

  // 'microtask 1' | 'microtask 2' | 'sync' | 'then 1' | 'then 2'
  '03-microtask-fifo': [],

  // 'a1' | 'a2' | 'a3' | 'b1' | 'b2' | 'b3' | 'sync'
  '04-two-chains': [],

  // 'first: after await' | 'first: before await' | 'script end' |
  // 'second: after await' | 'second: before await' | 'then'
  '05-async-await': [],

  // 'a1' | 'a2' | 'b1' | 'b2' | 'b3' | 'b4' | 'b5'
  '06-return-promise': [],

  // 'reject: catch' | 'reject: finally' | 'reject: then' |
  // 'resolve 1' | 'resolve 2' | 'resolve 3' | 'sync'
  '07-reject-catch-finally': [],

  // 'chain 1' | 'chain 2' | 'chain 3' | 'sync' |
  // 'thenable: resolved' | 'thenable: then called'
  '08-thenable': [],

  // 'promise' | 'sync' | 'timeout 1' | 'timeout 1: microtask' | 'timeout 2'
  '09-timeout-microtask-interleave': [],

  // 'microtask: first' | 'microtask: inner' | 'microtask: outer' |
  // 'sync' | 'timeout: inner' | 'timeout: outer'
  '10-nested-scheduling': [],

  // 'microtask' | 'nextTick' | 'nextTick: nested' | 'promise' | 'sync' | 'timeout'
  '11-node-next-tick': [],

  // 'async: after thenable' | 'async: end' | 'async: start' | 'executor' |
  // 'script end' | 'then 1' | 'then 1: microtask' | 'then 2' |
  // 'timeout 1' | 'timeout 1: microtask' | 'timeout 2'
  '12-boss-fight': [],
};
