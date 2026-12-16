import { scaleLog } from "d3-scale";
import { describe, expect, it } from "vitest";
import type { ChartScale } from "../../src/types";
import { verticalChart } from "./utils/chartElement";
import { mountHeadless } from "./utils/mountHeadless";

// Two log scales of different bases place values at the same pixels but
// give different ticks. An external axis drawn from the scale onScaleChange
// reported must get the new ticks.

const DATA = [1, 2, 4, 8, 16, 32, 64].map((y, x) => ({ x, y }));

const chart = (base: number, onScaleChange: (y: ChartScale) => void) =>
  verticalChart({
    data: DATA,
    xKey: "x",
    yKeys: ["y"],
    explicitSize: { width: 300, height: 200 },
    headless: true,
    yAxis: [{ domain: [1, 64], scale: () => scaleLog().base(base) }],
    onScaleChange: (_x, y) => onScaleChange(y),
    children: () => null,
  });

describe("onScaleChange and a scale factory's ticks", () => {
  it("reports a factory that changes only the ticks", async () => {
    const reported: ChartScale[] = [];
    const record = (y: ChartScale) => {
      reported.push(y);
    };
    const mounted = await mountHeadless(chart(10, record));
    expect(reported).toHaveLength(1);

    // A new inline factory with the same scale: nothing to report.
    await mounted.rerender(chart(10, record));
    expect(reported).toHaveLength(1);

    await mounted.rerender(chart(2, record));
    expect(reported).toHaveLength(2);
    const domain = reported[1]!.domain();
    expect(reported[1]!.ticks()).toEqual(
      scaleLog().base(2).domain(domain).ticks(),
    );
    expect(reported[1]!.ticks()).not.toEqual(reported[0]!.ticks());
    await mounted.unmount();
  });
});

describe("onScaleChange and the ticks at the axis's tick count", () => {
  // Over [1, 4], log bases 10 and 2 give the same default ticks, but four
  // ticks differ: 1, 2, 3, 4 against 1, 2, 4.
  const SHORT = [1, 2, 3, 4].map((y, x) => ({ x, y }));
  const short = (base: number, onScaleChange: (y: ChartScale) => void) =>
    verticalChart({
      data: SHORT,
      xKey: "x",
      yKeys: ["y"],
      explicitSize: { width: 300, height: 200 },
      headless: true,
      yAxis: [
        { domain: [1, 4], tickCount: 4, scale: () => scaleLog().base(base) },
      ],
      onScaleChange: (_x, y) => onScaleChange(y),
      children: () => null,
    });

  it("reports a factory whose ticks change only at that count", async () => {
    const reported: ChartScale[] = [];
    const record = (y: ChartScale) => {
      reported.push(y);
    };
    const mounted = await mountHeadless(short(10, record));
    await mounted.rerender(short(10, record));
    expect(reported).toHaveLength(1);

    await mounted.rerender(short(2, record));
    expect(reported).toHaveLength(2);
    const ascending = reported[1]!
      .ticks(4)
      .map(Number)
      .sort((p, q) => p - q);
    expect(ascending).toEqual([1, 2, 4]);
    await mounted.unmount();
  });
});
