import { describe, expect, it } from "vitest";
import {
  BAR_DATA,
  LABEL_COLORS,
  renderBarFeaturesChart,
  SERIES_COLORS,
} from "./fixtures/barFeaturesGrid";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// A label can sit inside its own bar ("bottom", or "top" on a negative
// bar) or overlap a neighbour, so labels must draw after the bars.

const font = loadTestFont();
const POSITIONS = ["top", "bottom", "left", "right"] as const;

describe("Bar and HorizontalBar draw their labels over their bars", () => {
  for (const mark of ["Bar", "HorizontalBar"] as const) {
    it.each(POSITIONS)(`${mark}, labels %s`, async (position) => {
      const scene = await recordSceneGraph(
        renderBarFeaturesChart(
          mark,
          BAR_DATA.mixed,
          { labels: position },
          {},
          font,
        ),
      );
      const at = (kind: "path" | "text", color: string) =>
        scene.order.flatMap(([k, c], i) =>
          k === kind && c === color ? [i] : [],
        );
      const bars = at("path", SERIES_COLORS[0]!);
      const labels = at("text", LABEL_COLORS[0]!);
      expect(bars).toHaveLength(1);
      expect(labels.length).toBeGreaterThan(0);
      expect(Math.min(...labels)).toBeGreaterThan(bars[0]!);
    });
  }
});
