/**
 * The simulator's contract: for every scenario it can visualize, its
 * simulated log order must equal the REAL execution order. If the model ever
 * diverges from the actual event loop, this suite fails.
 *
 * Browser-only scenarios run here against Node's MessageChannel and a
 * setTimeout-based rAF shim; both preserve the (race-free) orderings these
 * scenarios rely on. The web app additionally grades against the user's real
 * browser at runtime.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { runSimulation } from './engine.ts';
import { simScripts } from './sim-scripts.ts';
import { runScenario } from '../harness.ts';
import { scenariosFor } from '../scenarios.ts';

describe('simulator parity with real execution', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  for (const scenario of scenariosFor('browser')) {
    it(`${scenario.id} — simulated order matches reality`, async () => {
      if (typeof requestAnimationFrame !== 'function') {
        vi.stubGlobal(
          'requestAnimationFrame',
          (callback: (time: number) => void): number =>
            setTimeout(() => {
              callback(performance.now());
            }, 0) as unknown as number,
        );
      }

      const simulated = runSimulation(simScripts[scenario.id]);
      const actual = await runScenario(scenario.run);

      expect(simulated.logs).toEqual(actual);
    });
  }
});
