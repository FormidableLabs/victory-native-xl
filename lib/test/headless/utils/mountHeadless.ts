import React, { type ReactElement } from "react";
import { createSkiaRoot } from "./skiaInternals";

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Wait until the commit count stays the same for two timer ticks in a row:
 * an effect that sets state from a timer commits on the tick after next.
 * A tree still committing after `maxTicks` throws, so a test cannot read it
 * part way.
 */
const waitForIdle = async (commits: () => number, maxTicks = 50) => {
  let last = commits();
  let quiet = 0;
  for (let i = 0; i < maxTicks; i++) {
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
  let commits = 0;
  const onRender = () => {
    commits++;
  };
  const flushEffects = () => waitForIdle(() => commits);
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
    unmount: () => root.unmount(),
  };
};
