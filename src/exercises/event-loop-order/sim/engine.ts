/**
 * A small, spec-faithful event-loop simulator that powers the queue
 * visualizer. It models the queues the real engine hides: one FIFO microtask
 * queue (promise reaction jobs + queueMicrotask), a timer queue, a message
 * queue, and per-frame rAF batches — plus enough of the promise state
 * machine (reaction jobs, thenable-adoption jobs) that the interesting
 * behaviors (the two-tick adoption tax, rejection pass-through, thenable
 * jobs) EMERGE from the model rather than being hand-animated.
 *
 * Every scenario's simulated log order is asserted against its real
 * execution order in parity.test.ts — if this model ever lies, the suite
 * fails.
 */

export type SimLane = 'microtasks' | 'timers' | 'raf' | 'messages';

export interface SimSnapshot {
  /** What just happened, e.g. "queued 'timeout' → timers". */
  readonly description: string;
  /** Label of the callback currently executing, or null between callbacks. */
  readonly running: string | null;
  readonly queues: Readonly<Record<SimLane, readonly string[]>>;
  readonly logs: readonly string[];
}

export interface SimResult {
  readonly logs: readonly string[];
  readonly steps: readonly SimSnapshot[];
}

export interface SimThenable {
  readonly kind: 'sim-thenable';
  /** Label for the queued job that calls this thenable's `then`. */
  readonly jobLabel: string;
  readonly onAdopt: (resolve: (value?: unknown) => void) => void;
}

export interface SimPromise {
  then(
    jobLabel: string,
    onFulfilled?: (value: unknown) => unknown,
    onRejected?: (reason: unknown) => unknown,
  ): SimPromise;
  catch(jobLabel: string, onRejected: (reason: unknown) => unknown): SimPromise;
  finally(jobLabel: string, onFinally: () => void): SimPromise;
}

export interface SimRuntime {
  log(label: string): void;
  setTimeout(label: string, body: () => void): void;
  queueMicrotask(label: string, body: () => void): void;
  requestAnimationFrame(label: string, body: () => void): void;
  postMessage(label: string, body: () => void): void;
  /** Promise.resolve() */
  resolved(): SimPromise;
  /** Promise.reject(reason) */
  rejected(reason?: unknown): SimPromise;
  /**
   * Promise.resolve(value) for plain values and thenables. (Do not pass a
   * SimPromise: native Promise.resolve returns an existing promise as-is,
   * which this simulator does not model.)
   */
  resolvedWith(value: unknown): SimPromise;
  /** new Promise(executor) — the executor runs synchronously. */
  newPromise(
    executor: (resolve: (value?: unknown) => void, reject: (reason?: unknown) => void) => void,
  ): SimPromise;
  /** A thenable object whose `then` runs inside a queued adoption job. */
  thenable(jobLabel: string, onAdopt: (resolve: (value?: unknown) => void) => void): SimThenable;
}

export type SimScript = (rt: SimRuntime) => void;

interface SimTask {
  readonly label: string;
  readonly body: () => void;
}

type PromiseState = 'pending' | 'fulfilled' | 'rejected';

interface Reaction {
  readonly label: string;
  readonly derived: PromiseRecord;
  readonly kind: 'then' | 'finally';
  readonly onFulfilled?: ((value: unknown) => unknown) | undefined;
  readonly onRejected?: ((reason: unknown) => unknown) | undefined;
  readonly onFinally?: (() => void) | undefined;
}

interface PromiseRecord {
  state: PromiseState;
  result: unknown;
  /** Reactions waiting for this promise to settle. */
  reactions: Reaction[];
  /** Spec's "already resolved" guard: resolve/reject functions fire once. */
  alreadyResolved: boolean;
}

const MAX_MACROTASKS = 200;
const MAX_CALLBACKS = 10_000;

const isSimThenable = (value: unknown): value is SimThenable =>
  typeof value === 'object' &&
  value !== null &&
  'kind' in value &&
  (value as { kind: unknown }).kind === 'sim-thenable';

interface SimPromiseHandle extends SimPromise {
  readonly record: PromiseRecord;
}

const isSimPromiseHandle = (value: unknown): value is SimPromiseHandle =>
  typeof value === 'object' && value !== null && 'record' in value && 'then' in value;

export function runSimulation(script: SimScript): SimResult {
  const queues: Record<SimLane, SimTask[]> = {
    microtasks: [],
    timers: [],
    raf: [],
    messages: [],
  };
  const logs: string[] = [];
  const steps: SimSnapshot[] = [];
  let running: string | null = null;
  let callbackCount = 0;

  const snapshot = (description: string): void => {
    steps.push({
      description,
      running,
      queues: {
        microtasks: queues.microtasks.map((task) => task.label),
        timers: queues.timers.map((task) => task.label),
        raf: queues.raf.map((task) => task.label),
        messages: queues.messages.map((task) => task.label),
      },
      logs: [...logs],
    });
  };

  const enqueue = (lane: SimLane, label: string, body: () => void): void => {
    queues[lane].push({ label, body });
    snapshot(`queued '${label}' → ${lane}`);
  };

  const runCallback = (task: SimTask, context: string): void => {
    callbackCount += 1;
    if (callbackCount > MAX_CALLBACKS) {
      throw new Error(
        `Simulation did not settle within ${String(MAX_CALLBACKS)} callbacks. ` +
          'Is the script scheduling work forever?',
      );
    }
    running = task.label;
    snapshot(`running ${context} '${task.label}'`);
    task.body();
    running = null;
  };

  const drainMicrotasks = (): void => {
    for (;;) {
      const task = queues.microtasks.shift();
      if (task === undefined) {
        return;
      }
      runCallback(task, 'microtask');
    }
  };

  // --- promise machinery -------------------------------------------------

  const newRecord = (): PromiseRecord => ({
    state: 'pending',
    result: undefined,
    reactions: [],
    alreadyResolved: false,
  });

  const enqueueReactionJob = (source: PromiseRecord, reaction: Reaction): void => {
    enqueue('microtasks', reaction.label, () => {
      runReaction(source, reaction);
    });
  };

  const settle = (record: PromiseRecord, state: 'fulfilled' | 'rejected', result: unknown): void => {
    if (record.state !== 'pending') {
      return;
    }
    record.state = state;
    record.result = result;
    const pending = record.reactions;
    record.reactions = [];
    for (const reaction of pending) {
      enqueueReactionJob(record, reaction);
    }
  };

  /**
   * Spec ResolvePromise: plain values fulfill immediately; promises and
   * thenables cost one queued adoption job (whose `.then` registration on a
   * settled inner promise costs a second tick).
   */
  const resolveRecord = (record: PromiseRecord, value: unknown, originLabel: string): void => {
    if (record.alreadyResolved) {
      return;
    }
    record.alreadyResolved = true;

    if (isSimThenable(value)) {
      enqueue('microtasks', value.jobLabel, () => {
        value.onAdopt((thenableValue) => {
          if (isSimThenable(thenableValue) || isSimPromiseHandle(thenableValue)) {
            record.alreadyResolved = false;
            resolveRecord(record, thenableValue, value.jobLabel);
            return;
          }
          settle(record, 'fulfilled', thenableValue);
        });
      });
      return;
    }

    if (isSimPromiseHandle(value)) {
      enqueue('microtasks', `${originLabel}: adopt returned promise`, () => {
        registerReaction(value.record, {
          label: `${originLabel}: settle with adopted value`,
          derived: record,
          kind: 'then',
          onFulfilled: undefined,
          onRejected: undefined,
        });
      });
      return;
    }

    settle(record, 'fulfilled', value);
  };

  const rejectRecord = (record: PromiseRecord, reason: unknown): void => {
    if (record.alreadyResolved) {
      return;
    }
    record.alreadyResolved = true;
    settle(record, 'rejected', reason);
  };

  const registerReaction = (source: PromiseRecord, reaction: Reaction): void => {
    if (source.state === 'pending') {
      source.reactions.push(reaction);
      return;
    }
    enqueueReactionJob(source, reaction);
  };

  const runReaction = (source: PromiseRecord, reaction: Reaction): void => {
    const { derived } = reaction;

    if (reaction.kind === 'finally') {
      reaction.onFinally?.();
      // finally passes the source's settlement through untouched.
      if (source.state === 'fulfilled') {
        derived.alreadyResolved = true;
        settle(derived, 'fulfilled', source.result);
      } else {
        rejectRecord(derived, source.result);
      }
      return;
    }

    if (source.state === 'fulfilled') {
      if (reaction.onFulfilled === undefined) {
        derived.alreadyResolved = true;
        settle(derived, 'fulfilled', source.result);
        return;
      }
      resolveRecord(derived, reaction.onFulfilled(source.result), reaction.label);
      return;
    }

    if (reaction.onRejected === undefined) {
      rejectRecord(derived, source.result);
      return;
    }
    resolveRecord(derived, reaction.onRejected(source.result), reaction.label);
  };

  const wrap = (record: PromiseRecord): SimPromiseHandle => ({
    record,
    then(jobLabel, onFulfilled, onRejected) {
      const derived = newRecord();
      registerReaction(record, {
        label: jobLabel,
        derived,
        kind: 'then',
        onFulfilled,
        onRejected,
      });
      return wrap(derived);
    },
    catch(jobLabel, onRejected) {
      return this.then(jobLabel, undefined, onRejected);
    },
    finally(jobLabel, onFinally) {
      const derived = newRecord();
      registerReaction(record, {
        label: jobLabel,
        derived,
        kind: 'finally',
        onFinally,
      });
      return wrap(derived);
    },
  });

  // --- the runtime handed to sim scripts ---------------------------------

  const rt: SimRuntime = {
    log(label) {
      logs.push(label);
      snapshot(`logged '${label}'`);
    },
    setTimeout(label, body) {
      enqueue('timers', label, body);
    },
    queueMicrotask(label, body) {
      enqueue('microtasks', label, body);
    },
    requestAnimationFrame(label, body) {
      enqueue('raf', label, body);
    },
    postMessage(label, body) {
      enqueue('messages', label, body);
    },
    resolved() {
      const record = newRecord();
      record.alreadyResolved = true;
      record.state = 'fulfilled';
      return wrap(record);
    },
    rejected(reason) {
      const record = newRecord();
      record.alreadyResolved = true;
      record.state = 'rejected';
      record.result = reason;
      return wrap(record);
    },
    resolvedWith(value) {
      const record = newRecord();
      resolveRecord(record, value, 'resolve');
      return wrap(record);
    },
    newPromise(executor) {
      const record = newRecord();
      executor(
        (value) => {
          resolveRecord(record, value, 'resolve');
        },
        (reason) => {
          rejectRecord(record, reason);
        },
      );
      return wrap(record);
    },
    thenable(jobLabel, onAdopt) {
      return { kind: 'sim-thenable', jobLabel, onAdopt };
    },
  };

  // --- the event loop ----------------------------------------------------

  snapshot('script starts');
  runCallback({ label: 'script', body: () => script(rt) }, 'the');
  drainMicrotasks();

  let macrotaskCount = 0;
  while (
    queues.messages.length > 0 ||
    queues.timers.length > 0 ||
    queues.raf.length > 0
  ) {
    macrotaskCount += 1;
    if (macrotaskCount > MAX_MACROTASKS) {
      throw new Error(
        `Simulation did not settle within ${String(MAX_MACROTASKS)} macrotasks. ` +
          'Is the script scheduling work forever?',
      );
    }

    const message = queues.messages.shift();
    if (message !== undefined) {
      runCallback(message, 'message');
      drainMicrotasks();
      continue;
    }

    const timer = queues.timers.shift();
    if (timer !== undefined) {
      runCallback(timer, 'timer');
      drainMicrotasks();
      continue;
    }

    // A frame runs every rAF callback registered before it started; ones
    // registered during the frame wait for the next one.
    const frame = queues.raf.splice(0);
    snapshot('frame starts');
    for (const rafTask of frame) {
      runCallback(rafTask, 'rAF callback');
      drainMicrotasks();
    }
  }

  snapshot('all queues empty — settled');
  return { logs, steps };
}
