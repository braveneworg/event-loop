/**
 * Grades your answers in `predictions.ts` against what actually happens.
 *
 * Scenarios you have not attempted (empty prediction array) are skipped.
 * Failures tell you WHERE you went wrong, never what actually ran — no
 * spoilers. Run `pnpm reveal:event-loop` when you give up.
 */
import { describe, expect, it } from 'vitest';

import {
  checkPrediction,
  formatPredictionFailure,
  runScenario,
} from './harness.ts';
import { predictions } from './predictions.ts';
import { scenariosFor } from './scenarios.ts';

describe('event loop ordering challenge', () => {
  for (const scenario of scenariosFor('node')) {
    const predicted = predictions[scenario.id];

    it.skipIf(predicted.length === 0)(
      `${scenario.id} — ${scenario.title}`,
      async () => {
        const actual = await runScenario(scenario.run);
        const check = checkPrediction(predicted, actual);

        if (check.kind !== 'match') {
          expect.fail(
            `${formatPredictionFailure(check)}\nHint: ${scenario.hint}`,
          );
        }
      },
    );
  }
});
