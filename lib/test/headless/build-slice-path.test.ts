import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import type { PieSliceData } from "victory-native";
import {
  buildSlicePath,
  getSliceGeometry,
} from "../../src/pie/utils/buildSlicePath";
import type { DrawnPath } from "./utils/pieScene";

// buildSlicePath is the only slice path code, a pure worklet. Run here as plain
// JS (CanvasKit), outside React and Reanimated.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const record: Record<string, { slices: PieSliceData[]; paths: DrawnPath[] }> =
  JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "__characterization__", "pie.json"),
      "utf8",
    ),
  );

describe("buildSlicePath", () => {
  it("is a worklet", () => {
    expect(String(buildSlicePath)).toMatch(/^[^{]*\{\s*"worklet";/);
  });

  it("calls only worklets", () => {
    // Every function in the module and the geometry it imports, except
    // getSliceGeometry (JS thread), must run on the UI thread too.
    const source = ["sliceGeometry.ts", "buildSlicePath.ts"]
      .map((file) =>
        fs.readFileSync(
          path.join(__dirname, "../../src/pie/utils", file),
          "utf8",
        ),
      )
      .join("\n");
    const functions = [
      ...source.matchAll(/^(?:export )?const (\w+) = \(/gm),
    ].map((match) => match[1]!);
    expect(functions).toEqual([
      "getSliceGeometry",
      "getSliceCornerRadii",
      "addArc",
      "buildRoundedSlicePath",
      "buildSlicePath",
    ]);
    for (const name of functions.slice(1)) {
      const body = source.slice(source.indexOf(`const ${name} = (`));
      expect(body, name).toMatch(/^[^{]*\)(?::[^{]*)? =>\s*\{\s*"worklet";/);
    }
  });

  for (const [id, row] of Object.entries(record)) {
    if (id.endsWith(" animated")) continue;
    it(`builds the characterized slice paths: ${id}`, () => {
      const fills = row.paths
        .filter((drawn) => drawn.style === "fill")
        .map((drawn) => drawn.svg);
      const built = row.slices.map((slice) =>
        buildSlicePath(getSliceGeometry(slice)).toSVGString(),
      );
      expect(built).toEqual(fills);
    });
  }
});
