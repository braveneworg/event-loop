import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  checkPrediction,
  formatPredictionFailure,
  runScenario,
} from './harness.ts';
import type { PredictionFailure } from './harness.ts';

describe('runScenario', () => {
  it('captures synchronous logs in call order', async () => {
    const events = await runScenario((log) => {
      log('one');
      log('two');
      log('three');
    });

    expect(events).toEqual(['one', 'two', 'three']);
  });

  it('captures microtask logs after synchronous logs', async () => {
    const events = await runScenario((log) => {
      void Promise.resolve().then(() => log('microtask'));
      queueMicrotask(() => log('queued'));
      log('sync');
    });

    expect(events).toEqual(['sync', 'microtask', 'queued']);
  });

  it('captures nested macrotasks across multiple event loop turns', async () => {
    const events = await runScenario((log) => {
      setTimeout(() => {
        log('outer');
        setTimeout(() => {
          log('middle');
          setTimeout(() => log('inner'), 0);
        }, 0);
      }, 0);
      log('sync');
    });

    expect(events).toEqual(['sync', 'outer', 'middle', 'inner']);
  });

  it('captures microtasks scheduled from inside macrotasks', async () => {
    const events = await runScenario((log) => {
      setTimeout(() => {
        log('timeout');
        queueMicrotask(() => log('microtask-from-timeout'));
      }, 0);
    });

    expect(events).toEqual(['timeout', 'microtask-from-timeout']);
  });

  describe('when requestAnimationFrame exists', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('waits for pending animation frame callbacks before settling', async () => {
      // Shim rAF as a slow-ish timer: two quick quiet timeout turns would
      // otherwise settle before the frame callback fires.
      vi.stubGlobal(
        'requestAnimationFrame',
        (callback: (time: number) => void): number =>
          setTimeout(() => {
            callback(0);
          }, 5) as unknown as number,
      );

      const events = await runScenario((log) => {
        requestAnimationFrame(() => {
          log('frame');
        });
        log('sync');
      });

      expect(events).toEqual(['sync', 'frame']);
    });
  });

  it('throws when the scenario does not settle within maxTurns', async () => {
    const scheduleChain = (log: (label: string) => void, depth: number): void => {
      if (depth === 0) {
        return;
      }
      setTimeout(() => {
        log(`turn-${String(depth)}`);
        scheduleChain(log, depth - 1);
      }, 0);
    };

    await expect(
      runScenario((log) => scheduleChain(log, 10), { maxTurns: 3 }),
    ).rejects.toThrow(/did not settle/i);
  });
});

describe('checkPrediction', () => {
  it('returns match for an identical sequence', () => {
    const result = checkPrediction(['a', 'b', 'c'], ['a', 'b', 'c']);

    expect(result).toEqual({ kind: 'match' });
  });

  it('reports labels missing from the prediction', () => {
    const result = checkPrediction(['a'], ['a', 'b', 'c']);

    expect(result).toEqual({
      kind: 'wrong-labels',
      missing: ['b', 'c'],
      unexpected: [],
    });
  });

  it('reports predicted labels that never ran', () => {
    const result = checkPrediction(['a', 'typo'], ['a', 'b']);

    expect(result).toEqual({
      kind: 'wrong-labels',
      missing: ['b'],
      unexpected: ['typo'],
    });
  });

  it('reports count mismatches for repeated labels', () => {
    const result = checkPrediction(['a', 'b'], ['a', 'a', 'b']);

    expect(result).toEqual({
      kind: 'wrong-labels',
      missing: ['a'],
      unexpected: [],
    });
  });

  it('reports the first mismatch position without revealing the actual label', () => {
    const result = checkPrediction(['a', 'c', 'b', 'd'], ['a', 'b', 'c', 'd']);

    expect(result).toEqual({
      kind: 'wrong-order',
      firstMismatchIndex: 1,
      predictedLabel: 'c',
    });
  });
});

describe('formatPredictionFailure', () => {
  it('describes missing and unexpected labels', () => {
    const failure: PredictionFailure = {
      kind: 'wrong-labels',
      missing: ['b'],
      unexpected: ['typo'],
    };

    const message = formatPredictionFailure(failure);

    expect(message).toContain("'b'");
    expect(message).toContain("'typo'");
  });

  it('points at the first wrong step without leaking what actually ran there', () => {
    const failure: PredictionFailure = {
      kind: 'wrong-order',
      firstMismatchIndex: 2,
      predictedLabel: 'my-guess',
    };

    const message = formatPredictionFailure(failure);

    expect(message).toContain('step 3');
    expect(message).toContain("'my-guess'");
    expect(message).not.toMatch(/actual/i);
  });

  it('confirms the correct prefix length when the first steps were right', () => {
    const failure: PredictionFailure = {
      kind: 'wrong-order',
      firstMismatchIndex: 2,
      predictedLabel: 'x',
    };

    expect(formatPredictionFailure(failure)).toContain('first 2 steps are correct');
  });
});
