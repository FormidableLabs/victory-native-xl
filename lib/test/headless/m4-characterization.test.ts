import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  BAR_COLORS,
  BAR_GRID_DATA,
  type BarGridCapture,
  type BarGridOptions,
  MARKS,
  renderBarGridChart,
} from "./fixtures/m4Grid";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// Bar grid characterization: the paths, thickness and domains of every bar-like
// mark in point mode (the default). These never change. Record with
// VNXL_RECORD=1.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RECORD_PATH = path.join(__dirname, "__characterization__", "m4.json");
const RECORDING = process.env.VNXL_RECORD === "1";

const VARIANTS: { id: string; options: BarGridOptions }[] = [
  { id: "barWidth 10", options: { barWidth: 10 } },
  { id: "barCount 5", options: { barCount: 5 } },
  { id: "viewport", options: { viewport: true } },
];
const VARIED = new Set([
  "categorical n=3",
  "categorical n=12",
  "uniform n=12",
  "non-uniform n=4",
]);

const ROWS = MARKS.flatMap((mark) =>
  BAR_GRID_DATA.flatMap(({ id, data }) => [
    { id: `${mark} ${id}`, mark, data, options: {} },
    ...(VARIED.has(id)
      ? VARIANTS.map((variant) => ({
          id: `${mark} ${id} ${variant.id}`,
          mark,
          data,
          options: variant.options,
        }))
      : []),
  ]),
);

type BarGridRecord = BarGridCapture & { paths: Record<string, string[]> };

const recorded: Record<string, BarGridRecord> = fs.existsSync(RECORD_PATH)
  ? JSON.parse(fs.readFileSync(RECORD_PATH, "utf8"))
  : {};
const written: Record<string, BarGridRecord> = {};

describe("bar grid characterization (point mode)", () => {
  it.each(ROWS.map((row) => [row.id, row] as const))("%s", async (_, row) => {
    const capture: BarGridCapture = {};
    const scene = await recordSceneGraph(
      renderBarGridChart(row.mark, row.data, row.options, capture),
    );
    const plain: BarGridRecord = JSON.parse(
      JSON.stringify({ ...capture, paths: scene.paths }),
    );
    if (RECORDING) {
      written[row.id] = plain;
      return;
    }
    expect(recorded[row.id], `no record for "${row.id}"`).toBeDefined();
    expect(plain).toEqual(recorded[row.id]);
  });

  it("records every row and only those", () => {
    if (RECORDING) {
      fs.mkdirSync(path.dirname(RECORD_PATH), { recursive: true });
      fs.writeFileSync(RECORD_PATH, `${JSON.stringify(written, null, 1)}\n`);
      return;
    }
    expect(Object.keys(recorded).sort()).toEqual(
      ROWS.map(({ id }) => id).sort(),
    );
  });
});

// #546, #679: every bar lies inside the plot along the category axis. In
// point mode (the default) the first and last bars are cut in half at the
// plot edges, so this fails there: the bug, kept as an expected failure.
// With `categoryLayout="band"` it passes.
// A single bar already fits in both.
const B11_CASES = (["Bar", "HorizontalBar"] as const).flatMap((mark) =>
  BAR_GRID_DATA.filter(({ id }) =>
    /^(categorical|uniform) n=(2|3|12)$/.test(id),
  ).map(({ id, data }) => [`${mark} ${id}`, mark, data] as const),
);

const expectBarsInsidePlot = async (
  mark: "Bar" | "HorizontalBar",
  data: (typeof BAR_GRID_DATA)[number]["data"],
  options: BarGridOptions,
) => {
  const capture: BarGridCapture = {};
  const scene = await recordSceneGraph(
    renderBarGridChart(mark, data, options, capture),
  );
  const bounds = capture.chartBounds!;
  const [start, end] =
    mark === "Bar" ? [bounds.left, bounds.right] : [bounds.top, bounds.bottom];
  const svg = scene.paths[BAR_COLORS[0]!]!.join(" ");
  const coordinates = [
    ...svg.matchAll(/(-?[\d.]+(?:e-?\d+)?)[ ,](-?[\d.]+(?:e-?\d+)?)/g),
  ].map(([, x, y]) => Number(mark === "Bar" ? x : y));
  expect(coordinates.length).toBeGreaterThan(0);
  for (const c of coordinates) {
    expect(c).toBeGreaterThanOrEqual(start - 1e-6);
    expect(c).toBeLessThanOrEqual(end + 1e-6);
  }
};

describe("bars inside the plot along the category axis, point mode", () => {
  it.fails.each(B11_CASES)("%s", (_, mark, data) =>
    expectBarsInsidePlot(mark, data, {}),
  );
});

describe("bars inside the plot along the category axis, band mode", () => {
  it.each(B11_CASES)("%s", (_, mark, data) =>
    expectBarsInsidePlot(mark, data, { categoryLayout: "band" }),
  );
});
