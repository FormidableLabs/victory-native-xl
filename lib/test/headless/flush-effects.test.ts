import React from "react";
import { describe, expect, it } from "vitest";
import { mountHeadless } from "./utils/mountHeadless";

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

describe("mountHeadless", () => {
  it("waits for effects that update state across several timers", async () => {
    const scene = await mountHeadless(
      React.createElement(TimerChain, { to: 4 }),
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
