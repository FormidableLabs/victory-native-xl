import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  BAR_DATA,
  BAR_MARKS,
  type BarDataId,
  type BarFeaturesCapture,
  type BarFeaturesOptions,
  type BarMark,
  renderBarFeaturesChart,
} from "./fixtures/barFeaturesGrid";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// Bar features characterization: the paths and labels of Bar,
// HorizontalBar, BarGroup and HorizontalBarGroup. With none of the
// baseline, label context, range or minBarLength props set they never
// change. Rows tagged "log" draw on a log value axis, where scale(0) is
// not finite: without a baseline fallback their paths are NaN and nothing
// shows; the fallback draws them from the plot edge. Record with
// VNXL_RECORD=1.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RECORD_PATH = path.join(
  __dirname,
  "__characterization__",
  "bar-features.json",
);
const RECORDING = process.env.VNXL_RECORD === "1";

type Row = {
  id: string;
  mark: BarMark;
  data: BarDataId;
  options: BarFeaturesOptions;
  log?: boolean;
};

const isSingle = (mark: BarMark) => mark === "Bar" || mark === "HorizontalBar";
const defaultLabel = (mark: BarMark) =>
  mark === "Bar" ? ("top" as const) : ("right" as const);

const ROWS: Row[] = [
  ...BAR_MARKS.flatMap((mark) =>
    (["positive", "mixed"] as const).flatMap((data) =>
      (["point", "band"] as const).flatMap((layout) =>
        [false, true].map((rounded) => ({
          id: `${mark} ${data} ${layout}${rounded ? " rounded" : ""}`,
          mark,
          data,
          options: {
            categoryLayout: layout,
            rounded,
            ...(isSingle(mark) ? { labels: defaultLabel(mark) } : {}),
          },
        })),
      ),
    ),
  ),
  ...(["Bar", "HorizontalBar"] as const).flatMap((mark) => [
    ...(["top", "bottom", "left", "right"] as const).map((labels) => ({
      id: `${mark} mixed point labels ${labels}`,
      mark,
      data: "mixed" as const,
      options: { labels },
    })),
    {
      id: `${mark} mixed point labels formatted`,
      mark,
      data: "mixed" as const,
      options: {
        labels: defaultLabel(mark),
        formatLabel: (value: unknown) =>
          value == null ? "none" : `$${String(value)}`,
      },
    },
  ]),
  ...BAR_MARKS.map((mark) => ({
    id: `${mark} log value axis`,
    mark,
    data: "log" as const,
    options: {
      logValueAxis: true,
      ...(isSingle(mark) ? { labels: defaultLabel(mark) } : {}),
    },
    log: true,
  })),
];

type BarFeaturesRecord = BarFeaturesCapture & {
  paths: Record<string, string[]>;
  texts: Record<string, (string | number)[][]>;
};

export const renderRow = async (row: Row): Promise<BarFeaturesRecord> => {
  const capture: BarFeaturesCapture = {};
  const scene = await recordSceneGraph(
    renderBarFeaturesChart(
      row.mark,
      BAR_DATA[row.data],
      row.options,
      capture,
      loadTestFont(),
    ),
  );
  return JSON.parse(
    JSON.stringify({ ...capture, paths: scene.paths, texts: scene.texts }),
  );
};

const recorded: Record<string, BarFeaturesRecord> = fs.existsSync(RECORD_PATH)
  ? JSON.parse(fs.readFileSync(RECORD_PATH, "utf8"))
  : {};
const written: Record<string, BarFeaturesRecord> = {};

describe("bar features characterization", () => {
  it.each(ROWS.map((row) => [row.id, row] as const))("%s", async (_, row) => {
    const record = await renderRow(row);
    if (RECORDING) {
      written[row.id] = record;
      return;
    }
    expect(recorded[row.id], `no record for "${row.id}"`).toBeDefined();
    expect(record).toEqual(recorded[row.id]);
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
