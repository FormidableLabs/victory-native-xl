import type { ReactNode } from "react";

type ChainableGesture = {
  (..._args: unknown[]): ChainableGesture;
  [_key: string]: (..._args: unknown[]) => ChainableGesture;
};

// A Proxy answers every builder method, which TypeScript cannot see in its
// target; so the target is cast to the chain type here and below.
const chainableGesture = (): ChainableGesture => {
  const proxy: ChainableGesture = new Proxy((() => proxy) as ChainableGesture, {
    get: () => chainableGesture,
    apply: () => proxy,
  });
  return proxy;
};

/** The callbacks a recorded gesture chain was given, by builder method. */
export type RecordedGesture = Record<string, (...args: never[]) => unknown>;

// Off by default: a test opts in to record each Pan chain's callbacks and
// fire them itself.
let recordedPans: RecordedGesture[] | null = null;

export const __recordPanGestures = (on: boolean) => {
  recordedPans = on ? [] : null;
};

/** The last Pan chain built (the latest render's), or undefined. */
export const __lastPanGesture = () => recordedPans?.[recordedPans.length - 1];

/**
 * The last Pan chain built that was given `callback`: the press Pan when a
 * chart also builds transform Pans after it.
 */
export const __lastPanGestureWith = (callback: string) => {
  for (let i = (recordedPans?.length ?? 0) - 1; i >= 0; i--) {
    if (callback in recordedPans![i]!) return recordedPans![i];
  }
  return undefined;
};

const recordingGesture = (callbacks: RecordedGesture): ChainableGesture => {
  const proxy: ChainableGesture = new Proxy((() => proxy) as ChainableGesture, {
    get:
      (_target, key) =>
      (...args: unknown[]) => {
        if (typeof args[0] === "function") {
          // `typeof` narrows to `Function`, which has no call signature.
          callbacks[String(key)] = args[0] as RecordedGesture[string];
        }
        return proxy;
      },
    apply: () => proxy,
  });
  return proxy;
};

export const Gesture = {
  Race: (..._gestures: unknown[]) => chainableGesture(),
  Simultaneous: (..._gestures: unknown[]) => chainableGesture(),
  Exclusive: (..._gestures: unknown[]) => chainableGesture(),
  Pinch: () => chainableGesture(),
  Pan: () => {
    if (!recordedPans) return chainableGesture();
    const callbacks: RecordedGesture = {};
    recordedPans.push(callbacks);
    return recordingGesture(callbacks);
  },
  LongPress: () => chainableGesture(),
  Tap: () => chainableGesture(),
  Hover: () => chainableGesture(),
};

export type PanGesture = ReturnType<typeof Gesture.Pan>;
export type PinchGesture = ReturnType<typeof Gesture.Pinch>;
export type ComposedGesture = ReturnType<typeof Gesture.Race>;
export type GestureType = PanGesture | PinchGesture | ComposedGesture;
export type TouchData = { x: number; y: number };

let detectorRenders = 0;

/** How many times a GestureDetector has rendered so far. */
export const __gestureDetectorRenders = () => detectorRenders;

export function GestureDetector({ children }: { children?: ReactNode }) {
  detectorRenders++;
  return children;
}

export function GestureHandlerRootView({ children }: { children?: ReactNode }) {
  return children;
}
