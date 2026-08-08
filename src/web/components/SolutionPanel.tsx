export interface SolutionPanelProps {
  readonly actualOrder: readonly string[];
  readonly explanation: string;
}

/** The full spoiler: the real order plus the why. Rendered only when unlocked. */
export function SolutionPanel({
  actualOrder,
  explanation,
}: SolutionPanelProps): React.JSX.Element {
  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Actual order
        </h4>
        <ol className="mt-2 space-y-1">
          {actualOrder.map((label, index) => (
            <li key={`${label}-${String(index)}`} className="flex items-center gap-2">
              <span className="w-6 text-right font-mono text-xs text-slate-400">{index + 1}.</span>
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-sm text-slate-800">
                {label}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Why</h4>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">{explanation}</p>
      </div>
    </div>
  );
}
