import React, { type ReactElement } from "react";
import { createSkiaRoot, skiaScheduler, type Scheduler } from "./skiaInternals";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Resolves after the renders and effects that React has queued so far have
 * run: the Scheduler runs them before a later task of the same priority.
 */
const queuedReactWork = (scheduler: Scheduler) =>
  new Promise<void>((resolve) => {
    scheduler.unstable_scheduleCallback(scheduler.unstable_NormalPriority, () =>
      resolve(),
    );
  });

/**
 * Wait until the commit count stays the same for two timer ticks in a row.
 * Before each tick React runs its queued work, so a timer that an effect
 * starts fires before the tick. The state update from that timer commits
 * after the tick, so one quiet tick is not enough. A tree still committing
 * after `maxTicks` throws, so a test cannot read it part way.
 */
const waitForIdle = async (
  commits: () => number,
  scheduler: Scheduler,
  maxTicks = 50,
) => {
  let last = commits();
  let quiet = 0;
  for (let i = 0; i < maxTicks; i++) {
    await queuedReactWork(scheduler);
    await tick();
    const now = commits();
    quiet = now === last ? quiet + 1 : 0;
    last = now;
    if (quiet === 2) return;
  }
  throw new Error(`The tree still commits after ${maxTicks} timer ticks.`);
};

/**
 * Mount a Skia element tree headlessly and keep it mounted, so effects run
 * and the tree can be re-rendered with new props. `rerender` with an equal
 * element is a host re-render with unchanged props. `flushEffects` waits for
 * the commits that state set outside a render (a reaction, a timer) causes.
 */
export const mountHeadless = async (element: ReactElement) => {
  const root = createSkiaRoot();
  const scheduler = skiaScheduler();
  let commits = 0;
  const onRender = () => {
    commits++;
  };
  const flushEffects = () => waitForIdle(() => commits, scheduler);
  const render = async (next: ReactElement) => {
    await root.render(
      React.createElement(React.Profiler, { id: "headless", onRender }, next),
    );
    await flushEffects();
  };
  try {
    await render(element);
  } catch (error) {
    await root.unmount();
    throw error;
  }
  return {
    scene: () => root.sg,
    rerender: render,
    flushEffects,
    // Skia 3's React renderer runs the cleanups of passive effects after the
    // unmount resolves, so wait for them.
    unmount: async () => {
      await root.unmount();
      await flushEffects();
    },
  };
};
