/**
 * The puzzles. Read each scenario's `run` body (or its `code` mirror) and
 * predict the exact order of the `log(...)` calls.
 *
 * Node players: answer in `predictions.ts`, grade with `pnpm test`.
 * Web players: `pnpm dev` and play in the browser.
 *
 * Do not run them first — that is the whole game.
 */
import type { Scenario } from './harness.ts';

export type RuntimeEnvironment = 'node' | 'browser';

export interface EventLoopScenario {
  readonly id: string;
  readonly title: string;
  /** Where this scenario can actually execute. */
  readonly environments: readonly RuntimeEnvironment[];
  /**
   * Alphabetized label bank shown to the player. Lists every label appearing
   * in the code — which is not a promise that every one actually runs.
   */
  readonly labels: readonly string[];
  /** Shown when your prediction is wrong. Names the concept, not the answer. */
  readonly hint: string;
  /** Display mirror of `run` (plain JS, minus harness plumbing) for the web UI. */
  readonly code: string;
  readonly run: Scenario;
}

export const scenarios = [
  {
    id: '01-sync-then-timeout',
    title: 'The classic four',
    labels: ['promise', 'script end', 'script start', 'timeout'],
    environments: ['node', 'browser'],
    hint: 'Synchronous code runs to completion before any queue is touched, and the microtask queue always beats the macrotask queue.',
    code: `log('script start');

setTimeout(() => {
  log('timeout');
}, 0);

Promise.resolve().then(() => {
  log('promise');
});

log('script end');`,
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
    labels: ['after', 'before', 'executor', 'microtask', 'then'],
    environments: ['node', 'browser'],
    hint: 'The promise constructor runs its executor synchronously. A .then attached to an already-settled promise enqueues its reaction at attach time.',
    code: `log('before');

new Promise((resolve) => {
  log('executor');
  resolve();
}).then(() => {
  log('then');
});

queueMicrotask(() => {
  log('microtask');
});

log('after');`,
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
    labels: ['microtask 1', 'microtask 2', 'sync', 'then 1', 'then 2'],
    environments: ['node', 'browser'],
    hint: 'queueMicrotask callbacks and promise reactions share a single FIFO microtask queue.',
    code: `queueMicrotask(() => {
  log('microtask 1');
});

Promise.resolve().then(() => {
  log('then 1');
});

queueMicrotask(() => {
  log('microtask 2');
});

Promise.resolve().then(() => {
  log('then 2');
});

log('sync');`,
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
    labels: ['a1', 'a2', 'a3', 'b1', 'b2', 'b3', 'sync'],
    environments: ['node', 'browser'],
    hint: 'Each .then link costs one microtask tick — a chain does not run to completion in one go.',
    code: `Promise.resolve()
  .then(() => { log('a1'); })
  .then(() => { log('a2'); })
  .then(() => { log('a3'); });

Promise.resolve()
  .then(() => { log('b1'); })
  .then(() => { log('b2'); })
  .then(() => { log('b3'); });

log('sync');`,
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
    labels: [
      'first: after await',
      'first: before await',
      'script end',
      'second: after await',
      'second: before await',
      'then',
    ],
    environments: ['node', 'browser'],
    hint: 'An async function runs synchronously until its first await; the rest is scheduled as a microtask continuation.',
    code: `const first = async () => {
  log('first: before await');
  await undefined;
  log('first: after await');
};

const second = async () => {
  log('second: before await');
  await undefined;
  log('second: after await');
};

first();
second();

Promise.resolve().then(() => {
  log('then');
});

log('script end');`,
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
    labels: ['a1', 'a2', 'b1', 'b2', 'b3', 'b4', 'b5'],
    environments: ['node', 'browser'],
    hint: 'Resolving a promise with another promise is not free — adopting its state costs extra microtask ticks.',
    code: `Promise.resolve()
  .then(() => {
    log('a1');
    return Promise.resolve('a2');
  })
  .then((value) => { log(value); });

Promise.resolve()
  .then(() => { log('b1'); })
  .then(() => { log('b2'); })
  .then(() => { log('b3'); })
  .then(() => { log('b4'); })
  .then(() => { log('b5'); });`,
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
    labels: [
      'reject: catch',
      'reject: finally',
      'reject: then',
      'resolve 1',
      'resolve 2',
      'resolve 3',
      'sync',
    ],
    environments: ['node', 'browser'],
    hint: 'A .then link with no matching handler still consumes a microtask tick to pass the rejection along. Not every handler in the code runs.',
    code: `Promise.reject(new Error('boom'))
  .then(() => { log('reject: then'); })
  .catch(() => { log('reject: catch'); })
  .finally(() => { log('reject: finally'); });

Promise.resolve()
  .then(() => { log('resolve 1'); })
  .then(() => { log('resolve 2'); })
  .then(() => { log('resolve 3'); });

log('sync');`,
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
    labels: [
      'chain 1',
      'chain 2',
      'chain 3',
      'sync',
      'thenable: resolved',
      'thenable: then called',
    ],
    environments: ['node', 'browser'],
    hint: 'Promise.resolve(thenable) does not call .then synchronously — a job is queued to do it, and the resolution lands another tick later.',
    code: `const thenable = {
  then: (resolve) => {
    log('thenable: then called');
    resolve('thenable: resolved');
  },
};

Promise.resolve(thenable).then((value) => {
  log(value);
});

Promise.resolve()
  .then(() => { log('chain 1'); })
  .then(() => { log('chain 2'); })
  .then(() => { log('chain 3'); });

log('sync');`,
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
    labels: ['promise', 'sync', 'timeout 1', 'timeout 1: microtask', 'timeout 2'],
    environments: ['node', 'browser'],
    hint: 'The microtask queue is drained completely after every macrotask callback — not once per event loop turn.',
    code: `setTimeout(() => {
  log('timeout 1');
  queueMicrotask(() => {
    log('timeout 1: microtask');
  });
}, 0);

setTimeout(() => {
  log('timeout 2');
}, 0);

Promise.resolve().then(() => {
  log('promise');
});

log('sync');`,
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
    labels: [
      'microtask: first',
      'microtask: inner',
      'microtask: outer',
      'sync',
      'timeout: inner',
      'timeout: outer',
    ],
    environments: ['node', 'browser'],
    hint: 'A microtask queued from a microtask runs in the same drain. A timeout scheduled from a timeout waits for the next turn.',
    code: `setTimeout(() => {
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

log('sync');`,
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
    labels: ['microtask', 'nextTick', 'nextTick: nested', 'promise', 'sync', 'timeout'],
    environments: ['node'],
    hint: 'process.nextTick has its own queue that drains completely, nested ticks included. But WHEN it drains depends on where you are standing: in a CommonJS script it beats promises, while code called from an async (ESM) context is already inside a microtask drain.',
    code: `setTimeout(() => {
  log('timeout');
}, 0);

Promise.resolve().then(() => {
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

log('sync');`,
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
    labels: [
      'async: after thenable',
      'async: end',
      'async: start',
      'executor',
      'script end',
      'then 1',
      'then 1: microtask',
      'then 2',
      'timeout 1',
      'timeout 1: microtask',
      'timeout 2',
    ],
    environments: ['node', 'browser'],
    hint: 'Track the microtask queue as a literal FIFO list on paper. Awaiting a thenable costs more than awaiting a plain value.',
    code: `const main = async () => {
  log('async: start');
  await {
    then: (resolve) => {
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

main();

new Promise((resolve) => {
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

log('script end');`,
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
  {
    id: '13-animation-frames',
    title: 'Frames have a guest list',
    labels: ['microtask', 'next frame', 'raf a', 'raf a: microtask', 'raf b', 'sync'],
    environments: ['browser'],
    hint: 'requestAnimationFrame callbacks are batched per frame, and a frame is still a macrotask-like slot: microtasks drain after each callback, and a rAF registered during a frame waits for the next one.',
    code: `requestAnimationFrame(() => {
  log('raf a');
  queueMicrotask(() => {
    log('raf a: microtask');
  });
  requestAnimationFrame(() => {
    log('next frame');
  });
});

requestAnimationFrame(() => {
  log('raf b');
});

queueMicrotask(() => {
  log('microtask');
});

log('sync');`,
    run: (log) => {
      requestAnimationFrame(() => {
        log('raf a');
        queueMicrotask(() => {
          log('raf a: microtask');
        });
        requestAnimationFrame(() => {
          log('next frame');
        });
      });

      requestAnimationFrame(() => {
        log('raf b');
      });

      queueMicrotask(() => {
        log('microtask');
      });

      log('sync');
    },
  },
  {
    id: '14-message-channel',
    title: 'Ping-pong with a port',
    labels: ['message 1', 'message 1: microtask', 'message 2', 'promise', 'sync'],
    environments: ['browser'],
    hint: 'A posted message is delivered as a macrotask: after all pending microtasks, one delivery at a time, with a full microtask drain between deliveries.',
    code: `const channel = new MessageChannel();
let deliveries = 0;

channel.port2.onmessage = () => {
  deliveries += 1;
  if (deliveries === 1) {
    log('message 1');
    queueMicrotask(() => {
      log('message 1: microtask');
    });
    channel.port1.postMessage(null);
  } else {
    log('message 2');
    channel.port1.close();
    channel.port2.close();
  }
};

channel.port1.postMessage(null);

Promise.resolve().then(() => {
  log('promise');
});

log('sync');`,
    run: (log) => {
      const channel = new MessageChannel();
      let deliveries = 0;

      channel.port2.onmessage = () => {
        deliveries += 1;
        if (deliveries === 1) {
          log('message 1');
          queueMicrotask(() => {
            log('message 1: microtask');
          });
          channel.port1.postMessage(null);
        } else {
          log('message 2');
          channel.port1.close();
          channel.port2.close();
        }
      };

      channel.port1.postMessage(null);

      void Promise.resolve().then(() => {
        log('promise');
      });

      log('sync');
    },
  },
] as const satisfies readonly EventLoopScenario[];

export type ScenarioId = (typeof scenarios)[number]['id'];

type ScenarioEntry = (typeof scenarios)[number];

type InEnv<S, Env extends RuntimeEnvironment> = S extends {
  environments: readonly (infer E extends RuntimeEnvironment)[];
}
  ? Env extends E
    ? S
    : never
  : never;

type ScenariosInEnv<Env extends RuntimeEnvironment> = InEnv<ScenarioEntry, Env>;

export type NodeScenarioId = ScenariosInEnv<'node'>['id'];
export type BrowserScenarioId = ScenariosInEnv<'browser'>['id'];
export type BrowserScenario = ScenariosInEnv<'browser'>;

/** Scenarios runnable in the given environment, in registry order. */
export function scenariosFor<Env extends RuntimeEnvironment>(
  environment: Env,
): readonly ScenariosInEnv<Env>[] {
  const filtered = scenarios.filter((scenario) =>
    (scenario.environments as readonly RuntimeEnvironment[]).includes(environment),
  );
  // The runtime filter mirrors InEnv; the compiler cannot connect the two.
  return filtered as unknown as readonly ScenariosInEnv<Env>[];
}
