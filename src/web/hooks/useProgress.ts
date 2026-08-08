import { useCallback, useState } from 'react';

export const PROGRESS_STORAGE_KEY = 'event-loop-order/progress/v1';

export interface ScenarioProgress {
  readonly solved: boolean;
  readonly attempts: number;
}

export type ProgressMap = Readonly<Record<string, ScenarioProgress>>;

export interface UseProgressResult {
  readonly progress: ProgressMap;
  readonly recordAttempt: (scenarioId: string, solved: boolean) => void;
  readonly resetProgress: () => void;
}

const isScenarioProgress = (value: unknown): value is ScenarioProgress =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { solved: unknown }).solved === 'boolean' &&
  typeof (value as { attempts: unknown }).attempts === 'number';

const loadProgress = (): ProgressMap => {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (raw === null) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return {};
    }
    const entries = Object.entries(parsed).filter(([, value]) => isScenarioProgress(value));
    return Object.fromEntries(entries) as ProgressMap;
  } catch {
    return {};
  }
};

const saveProgress = (progress: ProgressMap): void => {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Storage full or unavailable — progress just won't persist.
  }
};

/** localStorage-backed scorecard: attempts and solves per scenario. */
export function useProgress(): UseProgressResult {
  const [progress, setProgress] = useState<ProgressMap>(loadProgress);

  const recordAttempt = useCallback((scenarioId: string, solved: boolean): void => {
    setProgress((current) => {
      const existing = current[scenarioId] ?? { solved: false, attempts: 0 };
      const next: ProgressMap = {
        ...current,
        [scenarioId]: {
          solved: existing.solved || solved,
          attempts: existing.attempts + 1,
        },
      };
      saveProgress(next);
      return next;
    });
  }, []);

  const resetProgress = useCallback((): void => {
    try {
      localStorage.removeItem(PROGRESS_STORAGE_KEY);
    } catch {
      // Ignore storage failures on reset.
    }
    setProgress({});
  }, []);

  return { progress, recordAttempt, resetProgress };
}
