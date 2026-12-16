import { describe, expect, it } from "vitest";
import { type ChartOverrides, verticalChart } from "./utils/chartElement";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph, type SceneText } from "./utils/recordSceneGraph";

const PRIMARY = "#000001";
const SECONDARY = "#000002";
const DATA = Array.from({ length: 10 }, (_, i) => ({
  x: i,
  t: (i * 87) / 9,
  h: 61 + ((i * 7) % 10) * (23 / 9),
}));

type YAxisProps = NonNullable<
  ChartOverrides<(typeof DATA)[number], "x", "t" | "h">["yAxis"]
>[number];

const render = (secondary: YAxisProps = {}) => {
  const font = loadTestFont();
  return recordSceneGraph(
    verticalChart({
      data: DATA,
      xKey: "x",
      yKeys: ["t", "h"],
      explicitSize: { width: 320, height: 240 },
      headless: true,
      children: () => null,
      yAxis: [
        { yKeys: ["t"], font, labelColor: PRIMARY },
        {
          yKeys: ["h"],
          font,
          labelColor: SECONDARY,
          axisSide: "right",
          ...secondary,
        },
      ],
    }),
  );
};

const labels = (texts: SceneText[] | undefined) =>
  (texts ?? []).map(([text, , y]) => ({ value: Number(text), y }));

const isNiceStep = (step: number) => {
  const mantissa = step / 10 ** Math.floor(Math.log10(step));
  return [1, 2, 5].some((nice) => Math.abs(mantissa - nice) < 1e-9);
};

describe("secondary y axis without tickValues", () => {
  it("labels the primary's tick heights with round, evenly stepped values", async () => {
    const scene = await render();
    const primary = labels(scene.texts[PRIMARY]);
    const secondary = labels(scene.texts[SECONDARY]);

    expect(secondary).toHaveLength(primary.length);
    secondary.forEach(({ y }, i) => expect(y).toBeCloseTo(primary[i]!.y, 6));
    const values = secondary.map(({ value }) => value).sort((a, b) => a - b);
    const step = values[1]! - values[0]!;
    expect(isNiceStep(step)).toBe(true);
    values.forEach((value, i) => {
      expect(value).toBeCloseTo(values[0]! + i * step, 9);
      expect(Math.abs(value / step - Math.round(value / step))).toBeLessThan(
        1e-9,
      );
    });
  });
});
