import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BAR_GRID_DATA,
  type BarGridCapture,
  renderBarGridChart,
} from "./fixtures/m4Grid";
import { recordSceneGraph } from "./utils/recordSceneGraph";

// Band layout: the category axis domain in band mode, both orientations.

const dataOf = (id: string) => BAR_GRID_DATA.find((row) => row.id === id)!.data;

const domainsOf = async (
  mark: "Bar" | "HorizontalBar",
  id: string,
  options: Parameters<typeof renderBarGridChart>[2],
) => {
  const capture: BarGridCapture = {};
  await recordSceneGraph(
    renderBarGridChart(mark, dataOf(id), options, capture),
  );
  return capture;
};

describe("band domain", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ["categorical n=1", [-0.5, 0.5]],
    ["categorical n=3", [-0.5, 2.5]],
    ["categorical n=12", [-0.5, 11.5]],
    ["uniform n=1", [9, 11]],
    ["uniform n=3", [5, 35]],
    ["non-uniform n=4", [-0.5, 7.5]],
  ])("vertical %s", async (id, domain) => {
    const { xDomain } = await domainsOf("Bar", id, { categoryLayout: "band" });
    expect(xDomain).toEqual(domain);
  });

  it.each([
    ["categorical n=1", [-0.5, 0.5]],
    ["categorical n=3", [-0.5, 2.5]],
    ["uniform n=3", [-0.5, 2.5]],
  ])("horizontal %s, over category indexes", async (id, domain) => {
    const { yDomain } = await domainsOf("HorizontalBar", id, {
      categoryLayout: "band",
    });
    // The horizontal category scale runs top to bottom.
    expect([...yDomain!].sort((a, b) => a - b)).toEqual(domain);
  });

  it("keeps an explicit domain.x exactly", async () => {
    const { xDomain } = await domainsOf("Bar", "uniform n=3", {
      categoryLayout: "band",
      domainX: [0, 40],
    });
    expect(xDomain).toEqual([0, 40]);
  });

  it("is today's domain in point mode, explicit or default", async () => {
    for (const id of ["categorical n=3", "uniform n=3"]) {
      const implicit = await domainsOf("Bar", id, {});
      const explicit = await domainsOf("Bar", id, { categoryLayout: "point" });
      expect(explicit.xDomain).toEqual(implicit.xDomain);
      expect(explicit.points).toEqual(implicit.points);
    }
  });

  it("keeps point mode on a log x, with one development warning per mount", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const point = await domainsOf("Bar", "uniform n=3", { xScale: "log" });
    expect(warn).not.toHaveBeenCalled();
    const band = await domainsOf("Bar", "uniform n=3", {
      xScale: "log",
      categoryLayout: "band",
    });
    expect(band.xDomain).toEqual(point.xDomain);
    expect(band.barWidth).toEqual(point.barWidth);
    const bandWarnings = warn.mock.calls.filter(([message]) =>
      String(message).includes("categoryLayout"),
    );
    expect(bandWarnings).toHaveLength(1);
  });
});
