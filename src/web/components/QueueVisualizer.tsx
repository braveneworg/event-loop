import { useEffect, useMemo, useState } from 'react';

import { runSimulation } from '../../exercises/event-loop-order/sim/engine.ts';
import type { SimLane, SimScript } from '../../exercises/event-loop-order/sim/engine.ts';

export interface QueueVisualizerProps {
  readonly script: SimScript;
}

const LANE_TITLES: Readonly<Record<SimLane, string>> = {
  microtasks: 'Microtask queue',
  timers: 'Timer queue',
  messages: 'Message queue',
  raf: 'rAF (next frame)',
};

const LANE_ORDER: readonly SimLane[] = ['microtasks', 'timers', 'messages', 'raf'];

const AUTOPLAY_INTERVAL_MS = 700;

/**
 * Steps through the simulated run of a scenario, showing the queues the real
 * engine hides. Promise reaction jobs, thenable-adoption jobs, and
 * pass-through links all appear as entries in the microtask lane.
 */
export function QueueVisualizer({ script }: QueueVisualizerProps): React.JSX.Element {
  const result = useMemo(() => runSimulation(script), [script]);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  const steps = result.steps;
  const lastIndex = steps.length - 1;
  const step = steps[stepIndex];

  const usedLanes = useMemo(
    () =>
      LANE_ORDER.filter((lane) =>
        steps.some((snapshot) => snapshot.queues[lane].length > 0),
      ),
    [steps],
  );

  useEffect(() => {
    if (!playing) {
      return;
    }
    const timer = setInterval(() => {
      setStepIndex((current) => {
        if (current >= lastIndex) {
          setPlaying(false);
          return current;
        }
        return current + 1;
      });
    }, AUTOPLAY_INTERVAL_MS);
    return () => {
      clearInterval(timer);
    };
  }, [playing, lastIndex]);

  if (step === undefined) {
    return <p className="text-sm text-slate-500">Nothing to visualize.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setStepIndex(0);
          }}
          disabled={stepIndex === 0}
          className="rounded border border-slate-300 px-2 py-1 text-sm disabled:opacity-40"
        >
          ⏮ Start
        </button>
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setStepIndex((current) => Math.max(0, current - 1));
          }}
          disabled={stepIndex === 0}
          className="rounded border border-slate-300 px-2 py-1 text-sm disabled:opacity-40"
        >
          ◀ Back
        </button>
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setStepIndex((current) => Math.min(lastIndex, current + 1));
          }}
          disabled={stepIndex === lastIndex}
          className="rounded border border-slate-300 px-2 py-1 text-sm disabled:opacity-40"
        >
          Next ▶
        </button>
        <button
          type="button"
          onClick={() => {
            if (stepIndex === lastIndex) {
              setStepIndex(0);
            }
            setPlaying((current) => !current);
          }}
          className="rounded border border-indigo-300 bg-indigo-50 px-2 py-1 text-sm text-indigo-800"
        >
          {playing ? '⏸ Pause' : '▶ Play'}
        </button>
        <span className="ml-auto font-mono text-xs text-slate-500">
          step {stepIndex + 1} / {steps.length}
        </span>
      </div>

      <div className="rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-sm text-slate-100">
        <span className="text-slate-400">now: </span>
        {step.description}
        {step.running !== null ? (
          <span className="text-slate-400">
            {' '}
            (running: <span className="text-amber-300">{step.running}</span>)
          </span>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {usedLanes.map((lane) => (
          <div key={lane} className="rounded-lg border border-slate-200 p-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {LANE_TITLES[lane]}
            </h4>
            {step.queues[lane].length === 0 ? (
              <p className="mt-2 text-xs text-slate-300">empty</p>
            ) : (
              <ol className="mt-2 space-y-1">
                {step.queues[lane].map((label, index) => (
                  <li
                    key={`${label}-${String(index)}`}
                    className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700"
                  >
                    {label}
                  </li>
                ))}
              </ol>
            )}
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-slate-200 p-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Console so far
        </h4>
        {step.logs.length === 0 ? (
          <p className="mt-2 text-xs text-slate-300">nothing logged yet</p>
        ) : (
          <ol className="mt-2 space-y-0.5">
            {step.logs.map((label, index) => (
              <li key={`${label}-${String(index)}`} className="font-mono text-xs text-slate-700">
                {index + 1}. {label}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
