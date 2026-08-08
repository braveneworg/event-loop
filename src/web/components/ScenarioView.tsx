import { useEffect, useState } from 'react';

import { GradeFeedback } from './GradeFeedback.tsx';
import { PredictionBuilder } from './PredictionBuilder.tsx';
import { QueueVisualizer } from './QueueVisualizer.tsx';
import { SolutionPanel } from './SolutionPanel.tsx';
import { checkPrediction, runScenario } from '../../exercises/event-loop-order/harness.ts';
import type { PredictionCheck } from '../../exercises/event-loop-order/harness.ts';
import type { BrowserScenario } from '../../exercises/event-loop-order/scenarios.ts';
import { simScripts } from '../../exercises/event-loop-order/sim/sim-scripts.ts';
import { solutions } from '../../exercises/event-loop-order/solutions.ts';
import type { ScenarioProgress } from '../hooks/useProgress.ts';

export interface ScenarioViewProps {
  readonly scenario: BrowserScenario;
  readonly progress: ScenarioProgress | undefined;
  readonly onGraded: (solved: boolean) => void;
}

/**
 * One puzzle: read the code, build a prediction, grade it against a real run
 * in THIS browser. The visualizer and solution stay locked until the
 * scenario is solved — or deliberately spoiled.
 */
export function ScenarioView({
  scenario,
  progress,
  onGraded,
}: ScenarioViewProps): React.JSX.Element {
  const [prediction, setPrediction] = useState<readonly string[]>([]);
  const [check, setCheck] = useState<PredictionCheck | null>(null);
  const [actualOrder, setActualOrder] = useState<readonly string[] | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [revealArmed, setRevealArmed] = useState(false);
  const [grading, setGrading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const solved = progress?.solved ?? false;
  const unlocked = solved || revealed;

  // If the scenario was solved in an earlier session (or just spoiled), the
  // solution panel still needs the real order — fetch it once, lazily.
  useEffect(() => {
    if (!unlocked || actualOrder !== null) {
      return;
    }
    let cancelled = false;
    void runScenario(scenario.run).then(
      (events) => {
        if (!cancelled) {
          setActualOrder(events);
        }
      },
      (runError: unknown) => {
        if (!cancelled) {
          setError(runError instanceof Error ? runError.message : String(runError));
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [unlocked, actualOrder, scenario]);

  const grade = async (): Promise<void> => {
    setGrading(true);
    setError(null);
    try {
      const actual = await runScenario(scenario.run);
      const result = checkPrediction(prediction, actual);
      setActualOrder(actual);
      setCheck(result);
      onGraded(result.kind === 'match');
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : String(runError));
    } finally {
      setGrading(false);
    }
  };

  return (
    <article className="space-y-6">
      <header>
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 className="text-xl font-bold text-slate-900">{scenario.title}</h2>
          <span className="font-mono text-xs text-slate-400">{scenario.id}</span>
          {solved ? (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
              solved
            </span>
          ) : null}
        </div>
        {progress !== undefined && progress.attempts > 0 ? (
          <p className="mt-1 text-xs text-slate-400">
            {progress.attempts} attempt{progress.attempts === 1 ? '' : 's'} so far
          </p>
        ) : null}
      </header>

      <section aria-label="Scenario code">
        <pre className="overflow-x-auto rounded-lg bg-slate-900 p-4 text-sm leading-relaxed text-slate-100">
          <code>{scenario.code}</code>
        </pre>
      </section>

      <section aria-label="Your prediction" className="rounded-lg border border-slate-200 p-4">
        <PredictionBuilder
          labels={scenario.labels}
          prediction={prediction}
          onChange={(next) => {
            setPrediction(next);
            setCheck(null);
          }}
          disabled={grading}
        />
        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            disabled={grading || prediction.length === 0}
            onClick={() => {
              void grade();
            }}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {grading ? 'Running in your browser…' : 'Run & grade'}
          </button>
          <button
            type="button"
            disabled={grading || prediction.length === 0}
            onClick={() => {
              setPrediction([]);
              setCheck(null);
            }}
            className="text-sm text-slate-500 underline-offset-2 hover:underline disabled:opacity-40"
          >
            Clear
          </button>
        </div>
      </section>

      {error !== null ? (
        <div className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900">
          The scenario failed to run: {error}
        </div>
      ) : null}

      {check !== null ? <GradeFeedback check={check} hint={scenario.hint} /> : null}

      {unlocked ? (
        <section className="space-y-4">
          <details className="rounded-lg border border-slate-200 p-4" open={!solved}>
            <summary className="cursor-pointer text-sm font-semibold text-slate-700">
              Queue visualizer — watch the run step by step
            </summary>
            <div className="mt-4">
              <QueueVisualizer script={simScripts[scenario.id]} />
            </div>
          </details>
          <details className="rounded-lg border border-slate-200 p-4">
            <summary className="cursor-pointer text-sm font-semibold text-slate-700">
              Solution — the actual order and why
            </summary>
            <div className="mt-4">
              {actualOrder !== null ? (
                <SolutionPanel actualOrder={actualOrder} explanation={solutions[scenario.id]} />
              ) : (
                <p className="text-sm text-slate-400">Running the scenario…</p>
              )}
            </div>
          </details>
        </section>
      ) : (
        <section className="rounded-lg border border-dashed border-slate-300 p-4">
          <p className="text-sm text-slate-500">
            The queue visualizer and the written solution unlock when you solve this scenario.
          </p>
          {revealArmed ? (
            <div className="mt-2 flex items-center gap-3">
              <p className="text-sm font-semibold text-rose-700">
                Sure? This shows the full answer.
              </p>
              <button
                type="button"
                onClick={() => {
                  setRevealed(true);
                }}
                className="rounded border border-rose-300 bg-rose-50 px-3 py-1 text-sm font-semibold text-rose-800"
              >
                Spoil it
              </button>
              <button
                type="button"
                onClick={() => {
                  setRevealArmed(false);
                }}
                className="text-sm text-slate-500 underline-offset-2 hover:underline"
              >
                Keep trying
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setRevealArmed(true);
              }}
              className="mt-2 text-sm text-slate-500 underline-offset-2 hover:underline"
            >
              I give up — reveal the spoilers
            </button>
          )}
        </section>
      )}
    </article>
  );
}
