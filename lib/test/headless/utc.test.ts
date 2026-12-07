import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { compareGoldenPng } from "./utils/compareGoldenPng";
import {
  utcCartesianChart,
  utcCartesianSize,
} from "./fixtures/utcCartesianChart";
import { renderHeadlessToPng } from "./utils/renderHeadlessToPng";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const goldenPath = path.join(__dirname, "__golden__", "utc.png");

describe("headless CartesianChart on a utc x scale", () => {
  it("matches the golden PNG", async () => {
    const png = await renderHeadlessToPng(
      utcCartesianChart,
      utcCartesianSize.width,
      utcCartesianSize.height,
    );

    compareGoldenPng(png, goldenPath);
    expect(png.length).toBeGreaterThan(0);
  });
});
