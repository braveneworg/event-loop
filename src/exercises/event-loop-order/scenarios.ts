/**
 * The puzzles. Read each scenario's `run` body and predict the exact order of
 * the `log(...)` calls, then write your answer in `predictions.ts`.
 *
 * Do not run them first — that is the whole game.
 */
import process from 'node:process';

import type { Scenario } from './harness.ts';

export interface EventLoopScenario {
  readonly id: string;
  readonly title: string;
  /** Shown when your prediction is wrong. Names the concept, not the answer. */
  readonly hint: string;
  readonly run: Scenario;
}

export const scenarios = [
  {
    id: '01-sync-then-timeout',
    title: 'The classic four',
    hint: 'Synchronous code runs to completion before any queue is touched, and the microtask queue always beats the macrotask queue.',
    run: (log) => {
      log('script start');

      setTimeout(() => {
        log('timeout');
      }, 0);

      void Promise.resolve().then(() => {
        log('promise');
      });

      log('script end');
    },
  },
  {
    id: '02-promise-executor',
    title: 'Executors are eager',
    hint: 'The promise constructor runs its executor synchronously. A .then attached to an already-settled promise enqueues its reaction at attach time.',
    run: (log) => {
      log('before');

      void new Promise<void>((resolve) => {
        log('executor');
        resolve();
      }).then(() => {
        log('then');
      });

      queueMicrotask(() => {
        log('microtask');
      });

      log('after');
    },
  },
  {
    id: '03-microtask-fifo',
    title: 'One queue, two APIs',
    hint: 'queueMicrotask callbacks and promise reactions share a single FIFO microtask queue.',
    run: (log) => {
      queueMicrotask(() => {
        log('microtask 1');
      });

      void Promise.resolve().then(() => {
        log('then 1');
      });

      queueMicrotask(() => {
        log('microtask 2');
      });

      void Promise.resolve().then(() => {
        log('then 2');
      });

      log('sync');
    },
  },
  {
    id: '04-two-chains',
    title: 'Chains take turns',
    hint: 'Each .then link costs one microtask tick — a chain does not run to completion in one go.',
    run: (log) => {
      void Promise.resolve()
        .then(() => {
          log('a1');
        })
        .then(() => {
          log('a2');
        })
        .then(() => {
          log('a3');
        });

      void Promise.resolve()
        .then(() => {
          log('b1');
        })
        .then(() => {
          log('b2');
        })
        .then(() => {
          log('b3');
        });

      log('sync');
    },
  },
  {
    id: '05-async-await',
    title: 'await is just .then',
    hint: 'An async function runs synchronously until its first await; the rest is scheduled as a microtask continuation.',
    run: (log) => {
      const first = async (): Promise<void> => {
        log('first: before await');
        await undefined;
        log('first: after await');
      };

      const second = async (): Promise<void> => {
        log('second: before await');
        await undefined;
        log('second: after await');
      };

      void first();
      void second();

      void Promise.resolve().then(() => {
        log('then');
      });

      log('script end');
    },
  },
  {
    id: '06-return-promise',
    title: 'The two-tick tax',
    hint: 'Resolving a promise with another promise is not free — adopting its state costs extra microtask ticks.',
    run: (log) => {
      void Promise.resolve()
        .then(() => {
          log('a1');
          return Promise.resolve('a2');
        })
        .then((value) => {
          log(value);
        });

      void Promise.resolve()
        .then(() => {
          log('b1');
        })
        .then(() => {
          log('b2');
        })
        .then(() => {
          log('b3');
        })
        .then(() => {
          log('b4');
        })
        .then(() => {
          log('b5');
        });
    },
  },
  {
    id: '07-reject-catch-finally',
    title: 'Rejections ride the same rails',
    hint: 'A .then link with no matching handler still consumes a microtask tick to pass the rejection along. Not every handler in the code runs.',
    run: (log) => {
      void Promise.reject(new Error('boom'))
        .then(() => {
          log('reject: then');
        })
        .catch(() => {
          log('reject: catch');
        })
        .finally(() => {
          log('reject: finally');
        });

      void Promise.resolve()
        .then(() => {
          log('resolve 1');
        })
        .then(() => {
          log('resolve 2');
        })
        .then(() => {
          log('resolve 3');
        });

      log('sync');
    },
  },
  {
    id: '08-thenable',
    title: 'Duck-typed promises',
    hint: 'Promise.resolve(thenable) does not call .then synchronously — a job is queued to do it, and the resolution lands another tick later.',
    run: (log) => {
      const thenable = {
        then: (resolve: (value: string) => void): void => {
          log('thenable: then called');
          resolve('thenable: resolved');
        },
      };

      void Promise.resolve(thenable).then((value) => {
        log(value);
      });

      void Promise.resolve()
        .then(() => {
          log('chain 1');
        })
        .then(() => {
          log('chain 2');
        })
        .then(() => {
          log('chain 3');
        });

      log('sync');
    },
  },
  {
    id: '09-timeout-microtask-interleave',
    title: 'Draining between timers',
    hint: 'The microtask queue is drained completely after every macrotask callback — not once per event loop turn.',
    run: (log) => {
      setTimeout(() => {
        log('timeout 1');
        queueMicrotask(() => {
          log('timeout 1: microtask');
        });
      }, 0);

      setTimeout(() => {
        log('timeout 2');
      }, 0);

      void Promise.resolve().then(() => {
        log('promise');
      });

      log('sync');
    },
  },
  {
    id: '10-nested-scheduling',
    title: 'Nesting all the way down',
    hint: 'A microtask queued from a microtask runs in the same drain. A timeout scheduled from a timeout waits for the next turn.',
    run: (log) => {
      setTimeout(() => {
        log('timeout: outer');

        setTimeout(() => {
          log('timeout: inner');
        }, 0);

        queueMicrotask(() => {
          log('microtask: outer');
          queueMicrotask(() => {
            log('microtask: inner');
          });
        });
      }, 0);

      queueMicrotask(() => {
        log('microtask: first');
      });

      log('sync');
    },
  },
  {
    id: '11-node-next-tick',
    title: "Node's jump-the-queue lane",
    hint: 'process.nextTick has its own queue that drains completely, nested ticks included. But WHEN it drains depends on where you are standing: in a CommonJS script it beats promises, while code called from an async (ESM) context is already inside a microtask drain.',
    run: (log) => {
      setTimeout(() => {
        log('timeout');
      }, 0);

      void Promise.resolve().then(() => {
        log('promise');
      });

      process.nextTick(() => {
        log('nextTick');
        process.nextTick(() => {
          log('nextTick: nested');
        });
      });

      queueMicrotask(() => {
        log('microtask');
      });

      log('sync');
    },
  },
  {
    id: '12-boss-fight',
    title: 'Everything everywhere all at once',
    hint: 'Track the microtask queue as a literal FIFO list on paper. Awaiting a thenable costs more than awaiting a plain value.',
    run: (log) => {
      const main = async (): Promise<void> => {
        log('async: start');
        await {
          then: (resolve: () => void): void => {
            resolve();
          },
        };
        log('async: after thenable');
        await undefined;
        log('async: end');
      };

      setTimeout(() => {
        log('timeout 1');
        queueMicrotask(() => {
          log('timeout 1: microtask');
        });
      }, 0);

      void main();

      void new Promise<void>((resolve) => {
        log('executor');
        resolve();
      })
        .then(() => {
          log('then 1');
          queueMicrotask(() => {
            log('then 1: microtask');
          });
        })
        .then(() => {
          log('then 2');
        });

      setTimeout(() => {
        log('timeout 2');
      }, 0);

      log('script end');
    },
  },
] as const satisfies readonly EventLoopScenario[];

export type ScenarioId = (typeof scenarios)[number]['id'];
