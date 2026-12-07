import { describe, expect, it } from "vitest";
import {
  type BarDatum,
  renderLabelContextChart,
} from "./fixtures/barLabelContext";
import { loadTestFont } from "./utils/loadTestFont";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// Bar label context: the formatter's second argument names the datum, the
// series and the x value, for categorical, numeric and Date x columns, in both
// orientations.

const font = loadTestFont();

const COLUMNS = {
  categorical: ["a", "b", "c"],
  numeric: [2, 5, 9],
  date: [
    new Date(Date.UTC(2026, 0, 1)),
    new Date(Date.UTC(2026, 0, 2)),
    new Date(Date.UTC(2026, 0, 4)),
  ],
} as const;

const xValueOf = (x: string | number | Date) =>
  x instanceof Date ? x.getTime() : x;

describe("the label context", () => {
  for (const mark of ["Bar", "HorizontalBar"] as const) {
    for (const [kind, xs] of Object.entries(COLUMNS)) {
      it(`${mark}, ${kind} x`, async () => {
        const data: BarDatum[] = xs.map((x, i) => ({
          x,
          y: [3, null, -4][i]!,
        }));
        const calls: unknown[][] = [];
        await recordSceneGraph(
          renderLabelContextChart(mark, data, font, (...args) => {
            calls.push(args);
            return "";
          }),
        );
        expect(calls).toEqual(
          data.map(({ x, y }, i) => [
            y,
            { datumIndex: i, seriesIndex: 0, xValue: xValueOf(x) },
          ]),
        );
      });
    }
  }
});
