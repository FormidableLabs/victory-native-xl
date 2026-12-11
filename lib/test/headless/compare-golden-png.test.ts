import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PNG } from "pngjs";
import { afterEach, describe, expect, it } from "vitest";
import { compareGoldenPng } from "./utils/compareGoldenPng";

const SIZE = 8;

const makePng = (paintRedSquare: boolean) => {
  const png = new PNG({ width: SIZE, height: SIZE });
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const offset = (y * SIZE + x) * 4;
      const red = paintRedSquare && x < 4 && y < 4;
      png.data[offset] = 255;
      png.data[offset + 1] = red ? 0 : 255;
      png.data[offset + 2] = red ? 0 : 255;
      png.data[offset + 3] = 255;
    }
  }
  return PNG.sync.write(png);
};

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("compareGoldenPng", () => {
  it("writes a diff image that marks the differing pixels", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vnxl-golden-"));
    tempDirs.push(dir);
    const goldenPath = path.join(dir, "case.png");
    fs.writeFileSync(goldenPath, makePng(false));

    expect(() => compareGoldenPng(makePng(true), goldenPath, false)).toThrow(
      /16 pixels differ/,
    );

    const diff = PNG.sync.read(
      fs.readFileSync(goldenPath.replace(/\.png$/, ".diff.png")),
    );
    const markedPixels = Array.from({ length: SIZE * SIZE }).filter(
      (_, index) => diff.data[index * 4 + 3] !== 0,
    ).length;
    expect(markedPixels).toBeGreaterThan(0);
  });
});
