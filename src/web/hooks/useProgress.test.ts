// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import { PROGRESS_STORAGE_KEY, useProgress } from './useProgress.ts';

describe('useProgress', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts with no recorded progress', () => {
    const { result } = renderHook(() => useProgress());

    expect(result.current.progress).toEqual({});
  });

  it('records attempts and solves', () => {
    const { result } = renderHook(() => useProgress());

    act(() => {
      result.current.recordAttempt('01-sync-then-timeout', false);
    });
    act(() => {
      result.current.recordAttempt('01-sync-then-timeout', true);
    });

    expect(result.current.progress['01-sync-then-timeout']).toEqual({
      solved: true,
      attempts: 2,
    });
  });

  it('keeps solved sticky across later failed attempts', () => {
    const { result } = renderHook(() => useProgress());

    act(() => {
      result.current.recordAttempt('03-microtask-fifo', true);
    });
    act(() => {
      result.current.recordAttempt('03-microtask-fifo', false);
    });

    expect(result.current.progress['03-microtask-fifo']).toEqual({
      solved: true,
      attempts: 2,
    });
  });

  it('persists progress to localStorage for the next session', () => {
    const first = renderHook(() => useProgress());
    act(() => {
      first.result.current.recordAttempt('02-promise-executor', true);
    });
    first.unmount();

    const second = renderHook(() => useProgress());

    expect(second.result.current.progress['02-promise-executor']).toEqual({
      solved: true,
      attempts: 1,
    });
  });

  it('resets progress and clears storage', () => {
    const { result } = renderHook(() => useProgress());

    act(() => {
      result.current.recordAttempt('01-sync-then-timeout', true);
    });
    act(() => {
      result.current.resetProgress();
    });

    expect(result.current.progress).toEqual({});
    expect(localStorage.getItem(PROGRESS_STORAGE_KEY)).toBeNull();
  });

  it('survives corrupted storage by starting fresh', () => {
    localStorage.setItem(PROGRESS_STORAGE_KEY, 'not json {');

    const { result } = renderHook(() => useProgress());

    expect(result.current.progress).toEqual({});
  });
});
