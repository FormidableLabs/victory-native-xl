import React from "react";
import { describe, expect, it } from "vitest";
import { mountHeadless } from "./utils/mountHeadless";
import { skiaScheduler } from "./utils/skiaInternals";

let shown = -1;

/** Counts up to `to`, one state update per timer, then stops. */
const TimerChain = ({ to }: { to: number }) => {
  const [count, setCount] = React.useState(0);
  React.useEffect(() => {
    if (count >= to) return;
    const timer = setTimeout(() => setCount(count + 1), 0);
    return () => clearTimeout(timer);
  }, [count, to]);
  shown = count;
  return null;
};

const busy = (ms: number) => {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    // Hold the thread, as a busy machine does.
  }
};

/**
 * Commits slower than one frame of React's Scheduler (5 ms), then keeps the
 * Scheduler busy for one more frame, as a busy machine can. The Scheduler
 * yields to the event loop twice before it runs the effects of this commit,
 * so timers run first.
 */
const SlowCommit = () => {
  busy(10);
  React.useLayoutEffect(() => {
    const scheduler = skiaScheduler();
    scheduler.unstable_scheduleCallback(
      scheduler.unstable_UserBlockingPriority,
      () => busy(10),
    );
  }, []);
  return null;
};

describe("mountHeadless", () => {
  it("waits for effects that update state across several timers", async () => {
    const scene = await mountHeadless(
      React.createElement(TimerChain, { to: 4 }),
    );
    expect(shown).toBe(4);
    await scene.unmount();
  });

  it("waits for effects that React runs after a slow commit", async () => {
    const scene = await mountHeadless(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(SlowCommit),
        React.createElement(TimerChain, { to: 4 }),
      ),
    );
    expect(shown).toBe(4);
    await scene.unmount();
  });

  it("throws when the tree never stops committing", async () => {
    await expect(
      mountHeadless(React.createElement(TimerChain, { to: Infinity })),
    ).rejects.toThrow(/still commits/);
  });
});
