import { describe, expect, it } from 'vitest';

import { runSimulation } from './engine.ts';

describe('runSimulation', () => {
  it('captures synchronous logs in order', () => {
    const result = runSimulation((rt) => {
      rt.log('one');
      rt.log('two');
    });

    expect(result.logs).toEqual(['one', 'two']);
  });

  it('runs microtasks in FIFO order across queueMicrotask and promise reactions', () => {
    const result = runSimulation((rt) => {
      rt.queueMicrotask('microtask 1', () => {
        rt.log('microtask 1');
      });
      rt.resolved().then('then 1', () => {
        rt.log('then 1');
      });
      rt.queueMicrotask('microtask 2', () => {
        rt.log('microtask 2');
      });
      rt.log('sync');
    });

    expect(result.logs).toEqual(['sync', 'microtask 1', 'then 1', 'microtask 2']);
  });

  it('drains the microtask queue after every timer callback', () => {
    const result = runSimulation((rt) => {
      rt.setTimeout('timeout 1', () => {
        rt.log('timeout 1');
        rt.queueMicrotask('timeout 1: microtask', () => {
          rt.log('timeout 1: microtask');
        });
      });
      rt.setTimeout('timeout 2', () => {
        rt.log('timeout 2');
      });
    });

    expect(result.logs).toEqual(['timeout 1', 'timeout 1: microtask', 'timeout 2']);
  });

  it('interleaves independent promise chains one tick per link', () => {
    const result = runSimulation((rt) => {
      rt.resolved()
        .then('a1', () => {
          rt.log('a1');
        })
        .then('a2', () => {
          rt.log('a2');
        });
      rt.resolved()
        .then('b1', () => {
          rt.log('b1');
        })
        .then('b2', () => {
          rt.log('b2');
        });
    });

    expect(result.logs).toEqual(['a1', 'b1', 'a2', 'b2']);
  });

  it('charges two extra ticks for adopting a returned promise', () => {
    const result = runSimulation((rt) => {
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
    });

    expect(result.logs).toEqual(['a1', 'b1', 'b2', 'b3', 'a2', 'b4', 'b5']);
  });

  it('passes rejections through unmatched .then links at one tick each', () => {
    const result = runSimulation((rt) => {
      rt.rejected(new Error('boom'))
        .then('reject: skip then', () => {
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
    });

    expect(result.logs).toEqual([
      'resolve 1',
      'reject: catch',
      'resolve 2',
      'reject: finally',
      'resolve 3',
    ]);
  });

  it('queues a job to call a thenable, costing one extra tick', () => {
    const result = runSimulation((rt) => {
      rt.resolvedWith(
        rt.thenable('thenable.then', (resolve) => {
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
    });

    expect(result.logs).toEqual([
      'sync',
      'thenable: then called',
      'chain 1',
      'thenable: resolved',
      'chain 2',
      'chain 3',
    ]);
  });

  it('runs the promise executor synchronously', () => {
    const result = runSimulation((rt) => {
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
    });

    expect(result.logs).toEqual(['before', 'executor', 'after', 'then', 'microtask']);
  });

  it('batches rAF callbacks per frame with microtask drains in between', () => {
    const result = runSimulation((rt) => {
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
    });

    expect(result.logs).toEqual([
      'sync',
      'microtask',
      'raf a',
      'raf a: microtask',
      'raf b',
      'next frame',
    ]);
  });

  it('delivers messages one macrotask at a time with drains in between', () => {
    const result = runSimulation((rt) => {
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
    });

    expect(result.logs).toEqual([
      'sync',
      'promise',
      'message 1',
      'message 1: microtask',
      'message 2',
    ]);
  });

  it('records step snapshots that end with empty queues and the final log', () => {
    const result = runSimulation((rt) => {
      rt.setTimeout('timeout', () => {
        rt.log('timeout');
      });
      rt.log('sync');
    });

    expect(result.steps.length).toBeGreaterThan(2);

    const first = result.steps[0];
    expect(first?.logs).toEqual([]);

    const last = result.steps[result.steps.length - 1];
    expect(last?.logs).toEqual(['sync', 'timeout']);
    expect(last?.queues.microtasks).toEqual([]);
    expect(last?.queues.timers).toEqual([]);

    const enqueueStep = result.steps.find((step) =>
      step.description.includes("queued 'timeout'"),
    );
    expect(enqueueStep?.queues.timers).toEqual(['timeout']);
  });

  it('throws when the simulation exceeds the safety cap instead of spinning forever', () => {
    expect(() => {
      runSimulation((rt) => {
        const loop = (): void => {
          rt.setTimeout('again', loop);
        };
        loop();
      });
    }).toThrow(/did not settle/i);
  });
});
