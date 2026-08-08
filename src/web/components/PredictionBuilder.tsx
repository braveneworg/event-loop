export interface PredictionBuilderProps {
  /** Alphabetized label bank; may include labels that never actually run. */
  readonly labels: readonly string[];
  readonly prediction: readonly string[];
  readonly onChange: (prediction: readonly string[]) => void;
  readonly disabled?: boolean;
}

/**
 * Click labels from the bank to append them to your predicted order; click a
 * step to remove it. Leaving a bank label unused is a legal move — nothing
 * guarantees every label in the code actually runs.
 */
export function PredictionBuilder({
  labels,
  prediction,
  onChange,
  disabled = false,
}: PredictionBuilderProps): React.JSX.Element {
  const addLabel = (label: string): void => {
    onChange([...prediction, label]);
  };

  const removeAt = (index: number): void => {
    onChange(prediction.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Label bank
          <span className="ml-2 font-normal normal-case text-slate-400">
            (alphabetized — not every label necessarily runs)
          </span>
        </h3>
        <ul className="mt-2 flex flex-wrap gap-2">
          {labels.map((label) => {
            const used = prediction.includes(label);
            return (
              <li key={label}>
                <button
                  type="button"
                  disabled={disabled || used}
                  onClick={() => {
                    addLabel(label);
                  }}
                  aria-label={`Add '${label}' to prediction`}
                  className="rounded-full border border-slate-300 bg-white px-3 py-1 font-mono text-sm text-slate-700 transition hover:border-indigo-400 hover:text-indigo-700 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
                >
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div>
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Your predicted order
        </h3>
        {prediction.length === 0 ? (
          <p className="mt-2 text-sm text-slate-400">
            Empty — click labels above in the order you think they log.
          </p>
        ) : (
          <ol className="mt-2 space-y-1">
            {prediction.map((label, index) => (
              // Labels are unique per scenario, so label+index is stable here.
              <li key={`${label}-${String(index)}`} className="flex items-center gap-2">
                <span className="w-6 text-right font-mono text-xs text-slate-400">
                  {index + 1}.
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    removeAt(index);
                  }}
                  aria-label={`Remove '${label}' from prediction`}
                  className="group flex items-center gap-2 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-sm text-slate-800 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed"
                >
                  {label}
                  <span aria-hidden="true" className="text-slate-300 group-hover:text-rose-400">
                    ×
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
