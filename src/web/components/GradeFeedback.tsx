import type { PredictionCheck } from '../../exercises/event-loop-order/harness.ts';

export interface GradeFeedbackProps {
  readonly check: PredictionCheck;
  readonly hint: string;
}

/**
 * Renders a grading result without spoiling the answer: a wrong order names
 * the first wrong step and what YOU put there — never what actually ran.
 */
export function GradeFeedback({ check, hint }: GradeFeedbackProps): React.JSX.Element {
  if (check.kind === 'match') {
    return (
      <div className="rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-emerald-900">
        <p className="font-semibold">Nailed it — that is exactly what happened.</p>
        <p className="mt-1 text-sm">
          The visualizer and solution below are unlocked for this scenario.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
      {check.kind === 'wrong-labels' ? (
        <div className="space-y-2">
          <p className="font-semibold">Not the right set of events yet.</p>
          {check.missing.length > 0 ? (
            <p className="text-sm">
              The scenario logged labels your prediction is missing:{' '}
              <span className="font-mono">{check.missing.join(', ')}</span>
            </p>
          ) : null}
          {check.unexpected.length > 0 ? (
            <p className="text-sm">
              Your prediction includes labels that never ran (a typo — or a callback that never
              fires?): <span className="font-mono">{check.unexpected.join(', ')}</span>
            </p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-2">
          <p className="font-semibold">Right events, wrong order.</p>
          <p className="text-sm">
            {check.firstMismatchIndex > 0 ? (
              <>
                The first {check.firstMismatchIndex}{' '}
                {check.firstMismatchIndex === 1 ? 'step is' : 'steps are'} correct, but{' '}
              </>
            ) : null}
            step {check.firstMismatchIndex + 1} is wrong — you predicted{' '}
            <span className="font-mono">'{check.predictedLabel}'</span> there.
          </p>
        </div>
      )}
      <p className="mt-3 border-t border-amber-200 pt-2 text-sm italic">Hint: {hint}</p>
    </div>
  );
}
