/**
 * Test harness for the event-loop ordering exercise.
 *
 * `runScenario` executes a scenario, captures every `log(...)` call, and keeps
 * turning the event loop until the scenario has nothing left scheduled.
 * `checkPrediction` compares a predicted order against the captured one and
 * reports failures WITHOUT revealing the actual order (no spoilers).
 */

export type Log = (label: string) => void;

/** A scenario schedules work synchronously; the harness waits for all of it. */
export type Scenario = (log: Log) => void;

export interface RunScenarioOptions {
  /** Maximum number of macrotask turns to wait before giving up. */
  maxTurns?: number;
}

export type PredictionFailure =
  | { kind: 'wrong-labels'; missing: string[]; unexpected: string[] }
  | { kind: 'wrong-order'; firstMismatchIndex: number; predictedLabel: string };

export type PredictionCheck = { kind: 'match' } | PredictionFailure;

const DEFAULT_MAX_TURNS = 50;

/** How many consecutive quiet macrotask turns count as "settled". */
const QUIET_TURNS_TO_SETTLE = 2;

/**
 * One settle-check turn: a 0 ms timeout, and — where rAF exists (browsers,
 * DOM test environments) — an animation frame as well. Without the frame
 * wait, a pending requestAnimationFrame callback (up to a frame away) could
 * be missed by two quick quiet timeout turns.
 */
const nextMacrotaskTurn = async (): Promise<void> => {
  const timer = new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

  if (typeof requestAnimationFrame === 'function') {
    const frame = new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        resolve();
      });
    });
    await Promise.all([timer, frame]);
    return;
  }

  await timer;
};

/**
 * Runs a scenario and returns every logged label in execution order.
 *
 * Settling strategy: after the synchronous part of the scenario runs, await
 * 0 ms timeouts in a loop. Each await lets one macrotask turn (and every
 * microtask queued along the way) complete. Once two consecutive turns
 * produce no new log entries, the scenario is considered settled.
 */
export async function runScenario(
  scenario: Scenario,
  options: RunScenarioOptions = {},
): Promise<string[]> {
  const maxTurns = options.maxTurns ?? DEFAULT_MAX_TURNS;
  const events: string[] = [];

  scenario((label) => {
    events.push(label);
  });

  let quietTurns = 0;
  let seenCount = events.length;

  for (let turn = 0; quietTurns < QUIET_TURNS_TO_SETTLE; turn += 1) {
    if (turn >= maxTurns) {
      throw new Error(
        `Scenario did not settle within ${String(maxTurns)} event loop turns. ` +
          'Is it scheduling work forever?',
      );
    }

    await nextMacrotaskTurn();

    if (events.length === seenCount) {
      quietTurns += 1;
    } else {
      quietTurns = 0;
      seenCount = events.length;
    }
  }

  return events;
}

const countByLabel = (labels: readonly string[]): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const label of labels) {
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return counts;
};

/**
 * Compares a predicted event order against the actual one.
 *
 * Checks the label multiset first (typos, missing or extra entries), and only
 * then the order — so a 'wrong-order' result always means "right labels,
 * wrong sequence". The actual label at the mismatch is deliberately not
 * included in the result: the exercise wants you to reason, not copy.
 */
export function checkPrediction(
  predicted: readonly string[],
  actual: readonly string[],
): PredictionCheck {
  const predictedCounts = countByLabel(predicted);
  const actualCounts = countByLabel(actual);

  const missing: string[] = [];
  for (const [label, actualCount] of actualCounts) {
    const predictedCount = predictedCounts.get(label) ?? 0;
    for (let i = predictedCount; i < actualCount; i += 1) {
      missing.push(label);
    }
  }

  const unexpected: string[] = [];
  for (const [label, predictedCount] of predictedCounts) {
    const actualCount = actualCounts.get(label) ?? 0;
    for (let i = actualCount; i < predictedCount; i += 1) {
      unexpected.push(label);
    }
  }

  if (missing.length > 0 || unexpected.length > 0) {
    return { kind: 'wrong-labels', missing, unexpected };
  }

  for (let i = 0; i < actual.length; i += 1) {
    if (predicted[i] !== actual[i]) {
      return {
        kind: 'wrong-order',
        firstMismatchIndex: i,
        predictedLabel: predicted[i] ?? '',
      };
    }
  }

  return { kind: 'match' };
}

const quoteList = (labels: readonly string[]): string =>
  labels.map((label) => `'${label}'`).join(', ');

/** Formats a failed check into a human-readable, spoiler-free message. */
export function formatPredictionFailure(failure: PredictionFailure): string {
  if (failure.kind === 'wrong-labels') {
    const parts: string[] = [];
    if (failure.missing.length > 0) {
      parts.push(
        `The scenario logged labels your prediction is missing: ${quoteList(failure.missing)}.`,
      );
    }
    if (failure.unexpected.length > 0) {
      parts.push(
        `Your prediction includes labels that never ran (a typo — or a callback that never fires?): ${quoteList(failure.unexpected)}.`,
      );
    }
    return parts.join(' ');
  }

  const step = failure.firstMismatchIndex + 1;
  const prefix =
    failure.firstMismatchIndex === 0
      ? ''
      : `The first ${String(failure.firstMismatchIndex)} steps are correct, but `;
  return (
    `${prefix}step ${String(step)} is wrong — you predicted '${failure.predictedLabel}' there. ` +
    'Re-read the scenario and think about which queue each callback lands in.'
  );
}
