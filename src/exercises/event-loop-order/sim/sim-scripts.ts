/**
 * Simulator versions of every browser-facing scenario, used by the queue
 * visualizer. Each script mirrors its scenario's `run` body, with async/await
 * desugared into the explicit continuations the engine schedules anyway —
 * which is exactly what the visualizer wants to show.
 *
 * parity.test.ts asserts each script's simulated log order equals the real
 * scenario's execution order.
 */
import type { SimScript } from './engine.ts';
import type { BrowserScenarioId } from '../scenarios.ts';

export const simScripts: Record<BrowserScenarioId, SimScript> = {
  '01-sync-then-timeout': (rt) => {
    rt.log('script start');
    rt.setTimeout('timeout', () => {
      rt.log('timeout');
    });
    rt.resolved().then('promise', () => {
      rt.log('promise');
    });
    rt.log('script end');
  },

  '02-promise-executor': (rt) => {
    rt.log('before');
    rt.newPromise((resolve) => {
      rt.log('executor');
      resolve(undefined);
    }).then('then', () => {
      rt.log('then');
    });
    rt.queueMicrotask('microtask', () => {
      rt.log('microtask');
    });
    rt.log('after');
  },

  '03-microtask-fifo': (rt) => {
    rt.queueMicrotask('microtask 1', () => {
      rt.log('microtask 1');
    });
    rt.resolved().then('then 1', () => {
      rt.log('then 1');
    });
    rt.queueMicrotask('microtask 2', () => {
      rt.log('microtask 2');
    });
    rt.resolved().then('then 2', () => {
      rt.log('then 2');
    });
    rt.log('sync');
  },

  '04-two-chains': (rt) => {
    rt.resolved()
      .then('a1', () => {
        rt.log('a1');
      })
      .then('a2', () => {
        rt.log('a2');
      })
      .then('a3', () => {
        rt.log('a3');
      });
    rt.resolved()
      .then('b1', () => {
        rt.log('b1');
      })
      .then('b2', () => {
        rt.log('b2');
      })
      .then('b3', () => {
        rt.log('b3');
      });
    rt.log('sync');
  },

  '05-async-await': (rt) => {
    // first(): synchronous until its await, continuation as a reaction job.
    rt.log('first: before await');
    rt.resolvedWith(undefined).then('first: after await', () => {
      rt.log('first: after await');
    });
    // second()
    rt.log('second: before await');
    rt.resolvedWith(undefined).then('second: after await', () => {
      rt.log('second: after await');
    });
    rt.resolved().then('then', () => {
      rt.log('then');
    });
    rt.log('script end');
  },

  '06-return-promise': (rt) => {
    rt.resolved()
      .then('a1', () => {
        rt.log('a1');
        return rt.resolvedWith('a2');
      })
      .then('log a2', (value) => {
        rt.log(String(value));
      });
    rt.resolved()
      .then('b1', () => {
        rt.log('b1');
      })
      .then('b2', () => {
        rt.log('b2');
      })
      .then('b3', () => {
        rt.log('b3');
      })
      .then('b4', () => {
        rt.log('b4');
      })
      .then('b5', () => {
        rt.log('b5');
      });
  },

  '07-reject-catch-finally': (rt) => {
    rt.rejected(new Error('boom'))
      .then('reject: skip .then', () => {
        rt.log('reject: then');
      })
      .catch('reject: catch', () => {
        rt.log('reject: catch');
      })
      .finally('reject: finally', () => {
        rt.log('reject: finally');
      });
    rt.resolved()
      .then('resolve 1', () => {
        rt.log('resolve 1');
      })
      .then('resolve 2', () => {
        rt.log('resolve 2');
      })
      .then('resolve 3', () => {
        rt.log('resolve 3');
      });
    rt.log('sync');
  },

  '08-thenable': (rt) => {
    rt.resolvedWith(
      rt.thenable('call thenable.then', (resolve) => {
        rt.log('thenable: then called');
        resolve('thenable: resolved');
      }),
    ).then('log resolved value', (value) => {
      rt.log(String(value));
    });
    rt.resolved()
      .then('chain 1', () => {
        rt.log('chain 1');
      })
      .then('chain 2', () => {
        rt.log('chain 2');
      })
      .then('chain 3', () => {
        rt.log('chain 3');
      });
    rt.log('sync');
  },

  '09-timeout-microtask-interleave': (rt) => {
    rt.setTimeout('timeout 1', () => {
      rt.log('timeout 1');
      rt.queueMicrotask('timeout 1: microtask', () => {
        rt.log('timeout 1: microtask');
      });
    });
    rt.setTimeout('timeout 2', () => {
      rt.log('timeout 2');
    });
    rt.resolved().then('promise', () => {
      rt.log('promise');
    });
    rt.log('sync');
  },

  '10-nested-scheduling': (rt) => {
    rt.setTimeout('timeout: outer', () => {
      rt.log('timeout: outer');
      rt.setTimeout('timeout: inner', () => {
        rt.log('timeout: inner');
      });
      rt.queueMicrotask('microtask: outer', () => {
        rt.log('microtask: outer');
        rt.queueMicrotask('microtask: inner', () => {
          rt.log('microtask: inner');
        });
      });
    });
    rt.queueMicrotask('microtask: first', () => {
      rt.log('microtask: first');
    });
    rt.log('sync');
  },

  '12-boss-fight': (rt) => {
    rt.setTimeout('timeout 1', () => {
      rt.log('timeout 1');
      rt.queueMicrotask('timeout 1: microtask', () => {
        rt.log('timeout 1: microtask');
      });
    });

    // main(): synchronous until `await thenable`.
    rt.log('async: start');
    rt.resolvedWith(
      rt.thenable('await thenable: call its then', (resolve) => {
        resolve(undefined);
      }),
    ).then('async: continue after thenable', () => {
      rt.log('async: after thenable');
      // `await undefined` → one more continuation.
      rt.resolvedWith(undefined).then('async: continue to end', () => {
        rt.log('async: end');
      });
    });

    rt.newPromise((resolve) => {
      rt.log('executor');
      resolve(undefined);
    })
      .then('then 1', () => {
        rt.log('then 1');
        rt.queueMicrotask('then 1: microtask', () => {
          rt.log('then 1: microtask');
        });
      })
      .then('then 2', () => {
        rt.log('then 2');
      });

    rt.setTimeout('timeout 2', () => {
      rt.log('timeout 2');
    });
    rt.log('script end');
  },

  '13-animation-frames': (rt) => {
    rt.requestAnimationFrame('raf a', () => {
      rt.log('raf a');
      rt.queueMicrotask('raf a: microtask', () => {
        rt.log('raf a: microtask');
      });
      rt.requestAnimationFrame('next frame', () => {
        rt.log('next frame');
      });
    });
    rt.requestAnimationFrame('raf b', () => {
      rt.log('raf b');
    });
    rt.queueMicrotask('microtask', () => {
      rt.log('microtask');
    });
    rt.log('sync');
  },

  '14-message-channel': (rt) => {
    rt.postMessage('message 1', () => {
      rt.log('message 1');
      rt.queueMicrotask('message 1: microtask', () => {
        rt.log('message 1: microtask');
      });
      rt.postMessage('message 2', () => {
        rt.log('message 2');
      });
    });
    rt.resolved().then('promise', () => {
      rt.log('promise');
    });
    rt.log('sync');
  },
};
