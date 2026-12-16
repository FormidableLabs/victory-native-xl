import { describe, expect, it } from "vitest";
import { type ChartOverrides, verticalChart } from "./utils/chartElement";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// Under `viewport.y` the y scale keeps the full data domain, so its ends map
// outside the plot. The x labels and the x title anchor on the plot edges,
// where the tick marks are, so a y viewport does not move them.

const X_LABEL = "#000001";
const DATA = Array.from({ length: 11 }, (_, i) => ({ x: i / 10, y: i * 10 }));

type XAxisProps = NonNullable<
  ChartOverrides<(typeof DATA)[number], "x", "y">["xAxis"]
>;

const CASES = (["bottom", "top"] as const).flatMap((axisSide) =>
  (["outset", "inset"] as const).flatMap((labelPosition) =>
    [0, 45].map((labelRotate) => ({ axisSide, labelPosition, labelRotate })),
  ),
);

const drawXTexts = async (
  props: XAxisProps,
  viewport?: { y: [number, number] },
) => {
  const font = loadTestFont();
  const scene = await recordSceneGraph(
    verticalChart({
      data: DATA,
      xKey: "x",
      yKeys: ["y"],
      explicitSize: { width: 320, height: 240 },
      headless: true,
      viewport,
      children: () => null,
      xAxis: {
        font,
        labelColor: X_LABEL,
        tickValues: [0, 0.5, 1],
        title: { text: "Week", font },
        ...props,
      },
    }),
  );
  return scene.texts[X_LABEL] ?? [];
};

describe("x labels under a y viewport", () => {
  it.each(CASES)(
    "$axisSide $labelPosition, rotated $labelRotate: labels and title sit where they do without one",
    async (props) => {
      const expected = await drawXTexts(props);
      expect(expected.map(([text]) => text)).toEqual(["0", "0.5", "1", "Week"]);
      expect(await drawXTexts(props, { y: [30, 60] })).toEqual(expected);
    },
  );
});
