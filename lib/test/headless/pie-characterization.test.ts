import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  type PieGridCapture,
  type PieGridOptions,
  pieRows,
  renderPieGridChart,
} from "./fixtures/pieGrid";
import { type DrawnPath, recordPiePaths } from "./utils/pieScene";

// Pie characterization: the slices, slice paths, angular inset paths and
// label positions of Pie.Chart. With padAngle, cornerRadius and animate
// unset these never change; the animated rows show a mounted animated
// slice draws its target. Record with VNXL_RECORD=1.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RECORD_PATH = path.join(__dirname, "__characterization__", "pie.json");
const RECORDING = process.env.VNXL_RECORD === "1";

type Row = { id: string; values: number[]; options: PieGridOptions };

const BASE_ROWS: Row[] = [
  { id: "pie", values: [10, 20, 30, 40], options: {} },
  { id: "pie start 45", values: [10, 20, 30, 40], options: { startAngle: 45 } },
  {
    id: "donut 50%",
    values: [10, 20, 30, 40],
    options: { innerRadius: "50%" },
  },
  { id: "donut 60px", values: [3, 1, 4, 1, 5], options: { innerRadius: 60 } },
  {
    id: "gauge 180",
    values: [30, 70],
    options: { innerRadius: "60%", circleSweepDegrees: 180, startAngle: 180 },
  },
  {
    id: "gauge 240 one value",
    values: [42],
    options: { innerRadius: "70%", circleSweepDegrees: 240, startAngle: 150 },
  },
  {
    id: "counterclockwise donut",
    values: [10, 20, 30, 40],
    options: { innerRadius: "40%", circleSweepDegrees: -360, startAngle: 90 },
  },
  {
    id: "counterclockwise gauge",
    values: [25, 50, 25],
    options: { innerRadius: 50, circleSweepDegrees: -270, startAngle: 0 },
  },
  { id: "zero and negative", values: [10, 0, -5, 25], options: {} },
  { id: "negatives summing below zero", values: [-3, 1, -4], options: {} },
  { id: "all zero", values: [0, 0, 0], options: { innerRadius: "50%" } },
  { id: "one slice pie (full circle)", values: [7], options: {} },
  {
    id: "one slice donut (full circle)",
    values: [7],
    options: { innerRadius: "50%" },
  },
  { id: "one positive of three", values: [0, 9, 0], options: {} },
  { id: "size 200", values: [5, 5, 10], options: { size: 200 } },
];

const ROWS: Row[] = [
  ...BASE_ROWS,
  ...BASE_ROWS.map((row) => ({
    ...row,
    id: `${row.id} animated`,
    options: { ...row.options, animate: true },
  })),
];

// A pad of 0, a pad that is not finite and positive, or a pad
// with fewer than two positive slices draws exactly the recorded row.
// So does a corner radius of 0 (or not positive), and any corner
// radius on a full circle or on zero sweeps; a positive one is carried on
// the slices (`cornerRadius`), so those rows compare the slices without it.
const SAME_AS_ROWS: (Row & { sameAs: string })[] = (
  [
    ["pie", 0],
    ["donut 50%", -10],
    ["counterclockwise gauge", Number.NaN],
    ["gauge 240 one value", 20],
    ["one slice donut (full circle)", 20],
    ["one positive of three", 15],
    ["negatives summing below zero", 15],
    ["all zero", 15],
    ["donut 60px animated", 0],
  ] as const
).map(([sameAs, padAngle]) => {
  const row = ROWS.find((candidate) => candidate.id === sameAs)!;
  return {
    ...row,
    id: `${row.id} with padAngle ${String(padAngle)}`,
    sameAs: row.id,
    options: { ...row.options, chartProps: { padAngle } },
  };
});

const CORNER_ROWS: (Row & { sameAs: string })[] = (
  [
    ["pie", 0],
    ["donut 60px", -6],
    ["counterclockwise gauge", Number.NaN],
    ["gauge 180 animated", 0],
    ["one slice pie (full circle)", 30],
    ["one slice donut (full circle)", 30],
    ["all zero", 12],
  ] as const
).map(([sameAs, cornerRadius]) => {
  const row = ROWS.find((candidate) => candidate.id === sameAs)!;
  return {
    ...row,
    id: `${row.id} with cornerRadius ${String(cornerRadius)}`,
    sameAs: row.id,
    options: { ...row.options, chartProps: { cornerRadius } },
  };
});

/** A slice as JSON holds it. */
type SliceRecord = Record<string, unknown>;

type PieRecord = {
  slices: SliceRecord[];
  labels: { x: number; y: number; midAngle: number }[];
  paths: DrawnPath[];
};

const recordPieRow = async (
  values: number[],
  options: PieGridOptions,
): Promise<PieRecord> => {
  const capture: PieGridCapture = { slices: [], labels: [] };
  const paths = await recordPiePaths(
    renderPieGridChart(pieRows(values), options, capture),
  );
  // The last render's slices: one per datum. The record predates
  // `index`, so it is checked here and left out.
  const slices = capture.slices
    .slice(-values.length)
    .map(({ index, ...slice }, position): SliceRecord => {
      expect(index).toBe(position);
      // center is a Skia point (it holds CanvasKit): keep its coordinates.
      return JSON.parse(
        JSON.stringify({
          ...slice,
          center: { x: slice.center.x, y: slice.center.y },
        }),
      );
    });
  return {
    slices,
    labels: capture.labels.slice(-values.length),
    paths,
  };
};

describe("pie characterization", () => {
  const recorded: Record<string, PieRecord> = RECORDING
    ? {}
    : JSON.parse(fs.readFileSync(RECORD_PATH, "utf8"));

  for (const row of ROWS) {
    it(row.id, async () => {
      const actual = await recordPieRow(row.values, row.options);
      if (RECORDING) {
        recorded[row.id] = actual;
        return;
      }
      expect(actual).toStrictEqual(recorded[row.id]);
    });
  }

  for (const row of RECORDING ? [] : SAME_AS_ROWS) {
    it(row.id, async () => {
      const actual = await recordPieRow(row.values, row.options);
      expect(actual).toStrictEqual(recorded[row.sameAs]);
    });
  }

  for (const row of RECORDING ? [] : CORNER_ROWS) {
    it(row.id, async () => {
      const actual = await recordPieRow(row.values, row.options);
      const requested = row.options.chartProps?.cornerRadius ?? 0;
      const slices = actual.slices.map((slice) => {
        const { cornerRadius, ...rest } = slice;
        expect(cornerRadius).toBe(requested > 0 ? requested : undefined);
        return rest;
      });
      expect({ ...actual, slices }).toStrictEqual(recorded[row.sameAs]);
    });
  }

  if (RECORDING) {
    it("writes the record", () => {
      fs.writeFileSync(RECORD_PATH, `${JSON.stringify(recorded, null, 2)}\n`);
    });
  }

  it("has a record for every row and no other", () => {
    if (RECORDING) return;
    expect(Object.keys(recorded).sort()).toEqual(
      ROWS.map((row) => row.id).sort(),
    );
  });
});
