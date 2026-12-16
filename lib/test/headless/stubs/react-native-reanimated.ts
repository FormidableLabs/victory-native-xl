import * as React from "react";
import type { ReactNode } from "react";

export type SharedValue<T> = {
  value: T;
  get(): T;
  set(value: T): void;
  modify(modifier?: (value: T) => T): void;
};

// Off by default: Skia then sees a shared value as a plain object, as every
// existing headless test expects. A test that renders a derived prop to
// pixels opts in, so Skia reads `.value` as it does under Reanimated.
let markSharedValues = false;

export const __markSharedValues = (on: boolean) => {
  markSharedValues = on;
};

// Off by default: withTiming returns its target, so a value jumps there, as
// every existing headless test expects. A test opts in: withTiming then
// returns an animation, which a shared value plays on the stub's clock as
// __advanceTime() moves it: linearly, or through the config's easing. A UI
// frame is then __advanceTime() and __flushDerived().
let animateTimings = false;
let clock = 0;
type Easing = (t: number) => number;
type TimingAnimation = {
  __stubTiming: true;
  to: number;
  duration: number;
  easing: Easing;
};
type Running = {
  from: number;
  to: number;
  start: number;
  duration: number;
  easing: Easing;
};
// A timing animation writes numbers into its box, whatever the box's `T`:
// the map holds each box as `{ current: unknown }`.
const running = new Map<{ current: unknown }, Running>();

const isTimingAnimation = (value: unknown): value is TimingAnimation =>
  typeof value === "object" &&
  value !== null &&
  "__stubTiming" in value &&
  value.__stubTiming === true;

export const __animateTimings = (on: boolean) => {
  animateTimings = on;
  clock = 0;
  running.clear();
};

/** Moves the clock: every running timing animation steps to the new time. */
export const __advanceTime = (ms: number) => {
  clock += ms;
  for (const [target, animation] of running) {
    const { from, to, start, duration, easing } = animation;
    const t = duration <= 0 ? 1 : Math.min(1, (clock - start) / duration);
    target.current = from + (to - from) * easing(t);
    if (t === 1) running.delete(target);
  }
};

// A shared value with the accessors Reanimated 3+ code calls.
const plainMutable = <T>(init: T): SharedValue<T> => ({
  ...(markSharedValues && { _isReanimatedSharedValue: true }),
  value: init,
  get() {
    return this.value;
  },
  set(value) {
    this.value = value;
  },
  modify(modifier) {
    if (modifier) this.value = modifier(this.value);
  },
});

// With timings on: a write of an animation starts it from the current value,
// any other write stops it.
const animatedMutable = <T>(init: T): SharedValue<T> => {
  const box = {
    ...(markSharedValues && { _isReanimatedSharedValue: true }),
    current: init,
    get value() {
      return box.current;
    },
    set value(next: T) {
      if (isTimingAnimation(next)) {
        running.set(box, {
          from: Number(box.current),
          to: next.to,
          start: clock,
          duration: next.duration,
          easing: next.easing,
        });
      } else {
        running.delete(box);
        box.current = next;
      }
    },
    get() {
      return box.value;
    },
    set(next: T) {
      box.value = next;
    },
    modify(modifier?: (value: T) => T) {
      if (modifier) box.value = modifier(box.value);
    },
  };
  return box;
};

const mutable = <T>(init: T): SharedValue<T> =>
  animateTimings ? animatedMutable(init) : plainMutable(init);

// Stable for the component's lifetime, as in Reanimated.
export function useSharedValue<T>(init: T): SharedValue<T> {
  return React.useState(() => mutable(init))[0];
}

/** A mounted mapper: a UI frame recomputes its value. */
type DerivedHolder = { recompute: () => void };

// Off by default: a derived value is computed in render, as every existing
// headless test expects. A test opts in to Reanimated 4.5's timing: a render
// keeps the old value, the new mapper starts in a passive effect, and values
// update only on a UI frame, __flushDerived().
let lagDerived = false;
const derivedHolders = new Set<DerivedHolder>();

export const __lagDerivedValues = (on: boolean) => {
  lagDerived = on;
  derivedHolders.clear();
  holdNewMappers = false;
  pendingHolders.clear();
};

/** A UI frame: every mounted mapper computes its value again. */
export const __flushDerived = () => {
  for (const holder of derivedHolders) holder.recompute();
};

// Off by default. On, a mapper mounted from now on does not run on UI frames
// until __startPendingMappers(): the frames between a commit and the passive
// effect that starts the new mapper, which a busy JS thread makes long.
let holdNewMappers = false;
const pendingHolders = new Set<DerivedHolder>();

export const __holdNewMappers = (on: boolean) => {
  holdNewMappers = on;
};

export const __startPendingMappers = () => {
  for (const holder of pendingHolders) derivedHolders.add(holder);
  pendingHolders.clear();
};

function useLaggedDerivedValue<T>(fn: () => T): SharedValue<T> {
  const [holder] = React.useState(() => {
    const created: DerivedHolder & {
      mapper: () => T;
      next: () => T;
      box: SharedValue<T>;
    } = {
      mapper: fn,
      next: fn,
      box: mutable(fn()),
      recompute: () => {
        created.box.value = created.mapper();
      },
    };
    return created;
  });
  holder.next = fn;
  React.useEffect(() => {
    holder.mapper = holder.next;
  });
  React.useEffect(() => {
    (holdNewMappers ? pendingHolders : derivedHolders).add(holder);
    return () => {
      derivedHolders.delete(holder);
      pendingHolders.delete(holder);
    };
  }, [holder]);
  return holder.box;
}

export function useDerivedValue<T>(fn: () => T): SharedValue<T> {
  // eslint-disable-next-line react-hooks/rules-of-hooks -- The mode is set before a test mounts, so a component calls the same hooks on every render.
  if (lagDerived) return useLaggedDerivedValue(fn);
  return mutable(fn());
}

export function makeMutable<T>(init: T): SharedValue<T> {
  return mutable(init);
}

export function isSharedValue(value: unknown): value is { value: unknown } {
  return typeof value === "object" && value !== null && "value" in value;
}

export function withTiming<T>(
  value: T,
  config?: { duration?: number; easing?: Easing },
): T {
  if (!animateTimings || typeof value !== "number") return value;
  const animation: TimingAnimation = {
    __stubTiming: true,
    to: value,
    duration: config?.duration ?? 300,
    easing: config?.easing ?? ((t) => t),
  };
  // Reanimated types an animation as the value it moves to.
  return animation as unknown as T;
}

export function withSpring<T>(value: T): T {
  return value;
}

export function withDecay(): number {
  return 0;
}

/** A mounted reaction: `step` runs it if its prepared value changed. */
type Reaction = { step: () => boolean };

// Off by default (reactions never run). A test opts in, then calls
// __flushReactions() after it changes shared values.
let reactionsEnabled = false;
const reactions = new Set<Reaction>();

export const __enableReactions = (on: boolean) => {
  reactionsEnabled = on;
  reactions.clear();
};

const shallowEqual = (a: unknown, b: unknown) => {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  const keysA = Object.keys(a);
  return (
    keysA.length === Object.keys(b).length &&
    keysA.every((key) => Object.is(Reflect.get(a, key), Reflect.get(b, key)))
  );
};

/**
 * Run every mounted reaction whose prepared value changed (or that has not
 * run yet), until none changes, as Reanimated does on the UI thread.
 */
export const __flushReactions = () => {
  for (let round = 0; round < 20; round++) {
    let ran = false;
    for (const reaction of reactions) {
      if (reaction.step()) ran = true;
    }
    if (!ran) return;
  }
  throw new Error("reactions did not settle");
};

export function useAnimatedReaction<T>(
  prepare: () => T,
  react: (current: T, previous: T | null) => void,
): void {
  const [reaction] = React.useState(() => {
    let primed = false;
    let previous: T | null = null;
    const created: Reaction & {
      prepare: () => T;
      react: (current: T, previous: T | null) => void;
    } = {
      prepare,
      react,
      step: () => {
        const current = created.prepare();
        if (primed && shallowEqual(current, previous)) return false;
        const last = primed ? previous : null;
        primed = true;
        previous = current;
        created.react(current, last);
        return true;
      },
    };
    return created;
  });
  // The latest render's closures, as Reanimated re-registers on deps.
  reaction.prepare = prepare;
  reaction.react = react;
  React.useEffect(() => {
    if (!reactionsEnabled) return;
    reactions.add(reaction);
    return () => {
      reactions.delete(reaction);
    };
  }, [reaction]);
}

export function runOnJS<T extends (...args: never[]) => unknown>(fn: T): T {
  return fn;
}

// Off by default: runOnUI runs at once, as every existing headless test
// expects. A test that checks which runtime runs a call opts in; the calls
// then wait for __flushUI(), which runs them as the UI runtime
// (globalThis._WORKLET true).
let deferUI = false;
let uiQueue: (() => void)[] = [];

export const __deferUI = (on: boolean) => {
  deferUI = on;
  if (!on) uiQueue = [];
};

export const __flushUI = () => {
  const global = globalThis;
  const previous = global._WORKLET;
  global._WORKLET = true;
  try {
    while (uiQueue.length > 0) uiQueue.shift()!();
  } finally {
    global._WORKLET = previous;
  }
};

// Off by default. On a device, every Skia object that runOnUI carries to the
// UI runtime arrives as a new JS object, so a path is never `===` to one the
// UI thread holds. A test that checks for that opts in; runOnUI then passes
// copies of the paths in its arguments (inside arrays and plain objects).
let copyPathsToUI = false;

export const __copyPathsToUI = (on: boolean) => {
  copyPathsToUI = on;
};

const isPath = (value: object): value is { copy: () => object } =>
  "toSVGString" in value &&
  typeof value.toSVGString === "function" &&
  "copy" in value &&
  typeof value.copy === "function";

const isPlainData = (value: object) => {
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  return Object.values(Object.getOwnPropertyDescriptors(value)).every(
    (descriptor) => "value" in descriptor,
  );
};

const copyPaths = (value: unknown): unknown => {
  if (typeof value !== "object" || value === null) return value;
  if (isPath(value)) return value.copy();
  if (Array.isArray(value)) return value.map(copyPaths);
  if (!isPlainData(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, copyPaths(item)]),
  );
};

// TypeScript does not see a wrapper of `fn` as a `T`, and `copyPaths`
// returns `unknown`: runOnUI casts its wrappers and the copied arguments
// back to the types of `fn`.
export function runOnUI<T extends (...args: never[]) => unknown>(fn: T): T {
  const call = (...args: Parameters<T>) =>
    fn(...((copyPathsToUI ? args.map(copyPaths) : args) as Parameters<T>));
  if (!deferUI) return (copyPathsToUI ? call : fn) as T;
  return ((...args: Parameters<T>) => {
    uiQueue.push(() => call(...args));
  }) as unknown as T;
}

export function useAnimatedStyle<T>(fn: () => T): T {
  return fn();
}

export const Animated = {
  View: ({ children }: { children?: ReactNode }) => children,
};

export default Animated;
