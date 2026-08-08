import { describe, expect, it } from 'vitest';

describe('toolchain sanity', () => {
  it('runs TypeScript through Vitest', () => {
    const answer: number = 42;

    expect(answer).toBe(42);
  });

  it('drains the microtask queue before running timer callbacks', async () => {
    const order: string[] = [];

    const timerDone = new Promise<void>((resolve) => {
      setTimeout(() => {
        order.push('macrotask');
        resolve();
      }, 0);
    });

    await Promise.resolve().then(() => {
      order.push('microtask');
    });

    await timerDone;

    expect(order).toEqual(['microtask', 'macrotask']);
  });
});
