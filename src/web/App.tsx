import { useState } from 'react';

import { ScenarioView } from './components/ScenarioView.tsx';
import { useProgress } from './hooks/useProgress.ts';
import { scenariosFor } from '../exercises/event-loop-order/scenarios.ts';
import type { BrowserScenarioId } from '../exercises/event-loop-order/scenarios.ts';

const browserScenarios = scenariosFor('browser');

export function App(): React.JSX.Element {
  const firstScenario = browserScenarios[0];
  if (firstScenario === undefined) {
    throw new Error('No browser scenarios registered');
  }

  const [selectedId, setSelectedId] = useState<BrowserScenarioId>(firstScenario.id);
  const [resetArmed, setResetArmed] = useState(false);
  const { progress, recordAttempt, resetProgress } = useProgress();

  const selected =
    browserScenarios.find((scenario) => scenario.id === selectedId) ?? firstScenario;
  const solvedCount = browserScenarios.filter(
    (scenario) => progress[scenario.id]?.solved === true,
  ).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6 lg:flex-row">
        <aside className="lg:w-72 lg:shrink-0">
          <header className="mb-4">
            <h1 className="text-lg font-bold">Event Loop Ordering Challenge</h1>
            <p className="mt-1 text-sm text-slate-500">
              Predict the exact log order — then let your browser be the referee.
            </p>
            <p className="mt-2 text-sm font-semibold text-indigo-700">
              {solvedCount} / {browserScenarios.length} solved
            </p>
          </header>

          <nav aria-label="Scenarios">
            <ol className="space-y-1">
              {browserScenarios.map((scenario) => {
                const entry = progress[scenario.id];
                const isSelected = scenario.id === selectedId;
                return (
                  <li key={scenario.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(scenario.id);
                      }}
                      aria-current={isSelected ? 'true' : undefined}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition ${
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <span className="truncate">
                        <span className="font-mono text-xs opacity-60">
                          {scenario.id.slice(0, 2)}
                        </span>{' '}
                        {scenario.title}
                      </span>
                      {entry?.solved === true ? (
                        <span aria-label="solved" className="shrink-0">
                          ✓
                        </span>
                      ) : entry !== undefined && entry.attempts > 0 ? (
                        <span
                          aria-label={`${String(entry.attempts)} attempts`}
                          className="shrink-0 font-mono text-xs opacity-60"
                        >
                          ×{entry.attempts}
                        </span>
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div className="mt-6 border-t border-slate-200 pt-4">
            {resetArmed ? (
              <div className="flex items-center gap-3 text-sm">
                <span className="font-semibold text-rose-700">Wipe all progress?</span>
                <button
                  type="button"
                  onClick={() => {
                    resetProgress();
                    setResetArmed(false);
                  }}
                  className="rounded border border-rose-300 bg-rose-50 px-2 py-1 font-semibold text-rose-800"
                >
                  Yes, wipe it
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setResetArmed(false);
                  }}
                  className="text-slate-500 underline-offset-2 hover:underline"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setResetArmed(true);
                }}
                className="text-sm text-slate-400 underline-offset-2 hover:underline"
              >
                Reset progress
              </button>
            )}
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <ScenarioView
            key={selected.id}
            scenario={selected}
            progress={progress[selected.id]}
            onGraded={(solved) => {
              recordAttempt(selected.id, solved);
            }}
          />
        </main>
      </div>
    </div>
  );
}
