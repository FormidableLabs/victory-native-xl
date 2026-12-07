import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import type { ChartBounds } from "victory-native";
import type { AxisLabelLayout } from "../../src/cartesian/utils/axis/getAxisLabelLayout";
import {
  AXIS_GRID_ROWS,
  type AxisGridCapture,
  edgeTickChart,
  type AxisGridRow,
  FRAME_COLOR,
  X_LABEL,
  X_LINE,
  Y_LABELS,
  Y_LINES,
} from "./fixtures/c1Grid";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// What each grid chart measures and draws, compared with the recorded JSON.
// Record this file again after an intentional change with
// `yarn workspace victory-native test:headless:record c1-characterization`.

// The label lists the transform measures: every getMaxAxisLabelLayout call
// (vertical: x, then each y axis; horizontal: each category axis, then x).
const measured = vi.hoisted((): { calls: string[][] } => ({ calls: [] }));
vi.mock(
  "../../src/cartesian/utils/axis/getAxisLabelLayout",
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import("../../src/cartesian/utils/axis/getAxisLabelLayout")
      >();
    return {
      ...original,
      getMaxAxisLabelLayout: <Label>(layouts: AxisLabelLayout<Label>[]) => {
        measured.calls.push(layouts.map(({ text }) => text));
        return original.getMaxAxisLabelLayout(layouts);
      },
    };
  },
);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RECORD_PATH = path.join(__dirname, "__characterization__", "c1.json");
const RECORDING = process.env.VNXL_RECORD === "1";

type AxisGridRecord = {
  chartBounds: ChartBounds;
  xTicks: unknown[];
  yTicks: unknown[];
  frame: number[][];
  measured: { x: string[]; y: string[][] };
  x: { lines: number[][]; labels: (string | number)[][] };
  y: { lines: number[][]; labels: (string | number)[][] }[];
};

/** The lists the last transform run measured: x, then each y axis. */
const getMeasuredLists = (row: AxisGridRow): [string[], string[][]] => {
  const lists = measured.calls.slice(-(1 + row.yAxisCount));
  return row.orientation === "vertical"
    ? [lists[0]!, lists.slice(1)]
    : [lists[lists.length - 1]!, lists.slice(0, -1)];
};

const recorded: Record<string, AxisGridRecord> = fs.existsSync(RECORD_PATH)
  ? JSON.parse(fs.readFileSync(RECORD_PATH, "utf8"))
  : {};
const written: Record<string, AxisGridRecord> = {};

describe("axis grid characterization", () => {
  const font = loadTestFont();

  it.each(AXIS_GRID_ROWS.map((row) => [row.id, row] as const))(
    "%s",
    async (_, row) => {
      let arg: Parameters<AxisGridCapture>[0] | undefined;
      measured.calls = [];
      const scene = await recordSceneGraph(
        row.chart(font, (next) => {
          arg = next;
        }),
      );
      const [xMeasured, yMeasured] = getMeasuredLists(row);
      const record: AxisGridRecord = {
        chartBounds: arg!.chartBounds,
        xTicks: arg!.xTicks,
        yTicks: arg!.yTicks,
        frame: scene.rects[FRAME_COLOR] ?? [],
        measured: { x: xMeasured, y: yMeasured },
        x: {
          lines: scene.lines[X_LINE] ?? [],
          labels: scene.texts[X_LABEL] ?? [],
        },
        y: Array.from({ length: row.yAxisCount }, (__, index) => ({
          lines: scene.lines[Y_LINES[index]!] ?? [],
          labels: scene.texts[Y_LABELS[index]!] ?? [],
        })),
      };
      // Round-trip through JSON so the comparison is what the file holds.
      const plain: AxisGridRecord = JSON.parse(JSON.stringify(record));
      if (RECORDING) {
        written[row.id] = plain;
        return;
      }
      expect(recorded[row.id], `no record for "${row.id}"`).toBeDefined();
      expect(plain).toEqual(recorded[row.id]);
    },
  );

  it("records every row and only those", () => {
    if (RECORDING) {
      fs.mkdirSync(path.dirname(RECORD_PATH), { recursive: true });
      fs.writeFileSync(RECORD_PATH, `${JSON.stringify(written, null, 1)}\n`);
      return;
    }
    expect(Object.keys(recorded).sort()).toEqual(
      AXIS_GRID_ROWS.map(({ id }) => id).sort(),
    );
  });
});

// On every grid row.
describe("axis anchors: frame and y labels follow the plot", () => {
  const font = loadTestFont();
  // Pixels: a tick within PLOT_WINDOW_TOLERANCE of the plot past an edge
  // counts as on it.
  const EDGE = 1e-6;
  const mount = async (row: (typeof AXIS_GRID_ROWS)[number]) => {
    let arg: Parameters<AxisGridCapture>[0] | undefined;
    const scene = await recordSceneGraph(
      row.chart(font, (next) => {
        arg = next;
      }),
    );
    return { scene, bounds: arg!.chartBounds };
  };

  // The frame is the plot rect, with or without a viewport.
  it.each(AXIS_GRID_ROWS.map((row) => [row.id, row] as const))(
    "frame is the plot rect: %s",
    async (_, row) => {
      const { scene, bounds } = await mount(row);
      expect(scene.rects[FRAME_COLOR]).toEqual([
        [
          bounds.left,
          bounds.top,
          bounds.right - bounds.left,
          bounds.bottom - bounds.top,
        ],
      ]);
    },
  );

  // A visible built-in y label has its tick inside the plot. Each
  // label is drawn after its tick's grid line, which gives the tick.
  it.each(AXIS_GRID_ROWS.map((row) => [row.id, row] as const))(
    "y labels have their tick inside the plot: %s",
    async (_, row) => {
      const { scene, bounds } = await mount(row);
      for (let axis = 0; axis < row.yAxisCount; axis++) {
        let tick: number | undefined;
        for (const [kind, color, index] of scene.order) {
          if (kind === "line" && color === Y_LINES[axis]) {
            tick = scene.lines[color]![index]![1];
          } else if (kind === "text" && color === Y_LABELS[axis]) {
            const label = scene.texts[color]![index]![0];
            expect(tick, `label ${label} has no grid line`).toBeDefined();
            expect(tick, `label ${label}`).toBeGreaterThanOrEqual(
              bounds.top - EDGE,
            );
            expect(tick, `label ${label}`).toBeLessThanOrEqual(
              bounds.bottom + EDGE,
            );
          }
        }
      }
    },
  );

  // At the top edge: a tick on the plot top keeps its label when float
  // error puts it a hair above the top. These heights put `yScale(80)`
  // 3.6e-15 to 1.4e-14 px above it.
  it.each([180, 187, 208, 250, 285])(
    "keeps the label of a tick on the plot top (height %i)",
    async (height) => {
      let bounds: Parameters<AxisGridCapture>[0]["chartBounds"] | undefined;
      const scene = await recordSceneGraph(
        edgeTickChart(font, height, (arg) => {
          bounds = arg.chartBounds;
        }),
      );
      expect(bounds!.top).toBe(16);
      expect((scene.texts[Y_LABELS[0]!] ?? []).map(([text]) => text)).toEqual([
        "80",
        "70",
        "60",
        "50",
        "40",
        "30",
      ]);
    },
  );
});

// On every row with a static viewport.
describe("axis window ticks: a viewport axis ticks its visible window", () => {
  const font = loadTestFont();
  const rows = AXIS_GRID_ROWS.filter(({ flips }) => flips.includes("viewport"));
  // Pixels: the window reaches PLOT_WINDOW_TOLERANCE of the plot past
  // each end.
  const EDGE = 1e-6;

  const mount = async (row: AxisGridRow) => {
    let arg: Parameters<AxisGridCapture>[0] | undefined;
    measured.calls = [];
    const scene = await recordSceneGraph(
      row.chart(font, (next) => {
        arg = next;
      }),
    );
    const [x, y] = getMeasuredLists(row);
    return { scene, bounds: arg!.chartBounds, measured: { x, y } };
  };

  const expectSubsequence = (drawn: string[], list: string[]) => {
    let from = 0;
    for (const label of drawn) {
      const at = list.indexOf(label, from);
      expect(at, `label ${label} in ${list.join(", ")}`).toBeGreaterThan(-1);
      from = at + 1;
    }
  };

  // Every generated tick lies in the window (its grid line is in the
  // plot), and each axis draws the list the transform measured (a fitting
  // category axis measures every label and draws some of them). Explicit
  // tickValues are drawn where they fall, as before.
  it.each(rows.map((row) => [row.id, row] as const))(
    "ticks lie in the window and match the measured list: %s",
    async (_, row) => {
      const { scene, bounds, measured: lists } = await mount(row);
      if (!row.xTickValues) {
        const lines = scene.lines[X_LINE] ?? [];
        for (const [x] of lines) {
          expect(x).toBeGreaterThanOrEqual(bounds.left - EDGE);
          expect(x).toBeLessThanOrEqual(bounds.right + EDGE);
        }
        if (row.xFitsLabels) {
          expect(lines.length).toBeLessThanOrEqual(lists.x.length);
        } else {
          expect(lines).toHaveLength(lists.x.length);
        }
        expectSubsequence(
          (scene.texts[X_LABEL] ?? []).map(([text]) => String(text)),
          lists.x,
        );
      }
      for (let axis = 0; axis < row.yAxisCount; axis++) {
        const lines = scene.lines[Y_LINES[axis]!] ?? [];
        for (const [, y] of lines) {
          expect(y).toBeGreaterThanOrEqual(bounds.top - EDGE);
          expect(y).toBeLessThanOrEqual(bounds.bottom + EDGE);
        }
        expect(lines).toHaveLength(lists.y[axis]!.length);
        expectSubsequence(
          (scene.texts[Y_LABELS[axis]!] ?? []).map(([text]) => String(text)),
          lists.y[axis]!,
        );
      }
    },
  );

  // A year of daily data on a 7-day viewport draws x labels.
  it.each(
    rows
      .filter(({ id }) => id.startsWith("daily year"))
      .map((row) => [row.id, row] as const),
  )("draws x labels for a year on a 7-day viewport: %s", async (_, row) => {
    const { scene, measured: lists } = await mount(row);
    expect((scene.texts[X_LABEL] ?? []).length).toBeGreaterThanOrEqual(2);
    // The window's end days sit on the plot edges; they are labelled too.
    expect((scene.texts[X_LABEL] ?? []).map(([text]) => String(text))).toEqual(
      lists.x,
    );
  });
});
