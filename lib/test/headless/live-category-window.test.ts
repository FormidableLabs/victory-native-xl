import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import type { ChartBounds } from "victory-native";
import {
  LIVE_CATEGORY_LABEL,
  liveCategoryChart,
  liveCategoryYChart,
  liveCategoryYearChart,
  linearYViewportChart,
} from "./fixtures/mountedCharts";
import { CATEGORY_LABEL_GAP } from "../../src/cartesian/utils/axis/fitCategoryTicks";
import { loadTestFont } from "./utils/loadTestFont";
import { mountHeadless } from "./utils/mountHeadless";
import type { SceneNode } from "./utils/skiaInternals";
import { readBoxed as read } from "./utils/readBoxed";
import { sceneTransform } from "./utils/sceneProps";

// Under a live transform on a static `viewport.x`, a categorical x axis with
// `enableRescaling` renders every category at the stride of the window list, so
// the labels the plot shows at identity are the window list.

const readOpacity = (value: unknown) => {
  if (typeof value === "number") return value;
  if (value && typeof value === "object" && "value" in value) {
    return Number(value.value);
  }
  return 1;
};

/**
 * The texts drawn in `color` with a visible (non-zero) group opacity, or
 * every text in `color` (the rendered list) with `all`.
 */
const visibleTexts = async (
  element: ReactElement,
  color: string,
  { all = false }: { all?: boolean } = {},
) => {
  const mounted = await mountHeadless(element);
  const texts: string[] = [];
  const walk = (node: SceneNode, opacity: number, inherited: string) => {
    const props = node.props ?? {};
    const own = typeof props.color === "string" ? props.color : inherited;
    const alpha = opacity * readOpacity(props.opacity);
    if (node.type === "skText" && own === color && (all || alpha > 0)) {
      texts.push(String(props.text));
    }
    for (const child of node.children ?? []) walk(child, alpha, own);
  };
  walk(mounted.scene(), 1, "");
  await mounted.unmount();
  return texts;
};

/**
 * The texts drawn in `color` with a visible group opacity, and where each
 * one starts along x, through the translations and scales above it.
 */
const drawnTexts = async (element: ReactElement, color: string) => {
  const mounted = await mountHeadless(element);
  const texts: { text: string; x: number }[] = [];
  const walk = (
    node: SceneNode,
    at: { scale: number; shift: number },
    opacity: number,
    inherited: string,
  ) => {
    const props = node.props ?? {};
    const here = { ...at };
    const steps = sceneTransform(read(props.transform));
    for (const step of steps) {
      if (step.translateX !== undefined)
        here.shift += here.scale * step.translateX;
      if (step.scaleX !== undefined) here.scale *= step.scaleX;
    }
    const own = typeof props.color === "string" ? props.color : inherited;
    const alpha = opacity * readOpacity(props.opacity);
    if (node.type === "skText" && own === color && alpha > 0) {
      texts.push({
        text: String(props.text),
        x: here.scale * Number(props.x) + here.shift,
      });
    }
    for (const child of node.children ?? []) walk(child, here, alpha, own);
  };
  walk(mounted.scene(), { scale: 1, shift: 0 }, 1, "");
  await mounted.unmount();
  return texts.sort((a, b) => a.x - b.x);
};

describe("categorical x under a live transform and a static viewport", () => {
  it("shows the window list's labels at identity", async () => {
    const texts = await visibleTexts(
      liveCategoryChart(loadTestFont()),
      LIVE_CATEGORY_LABEL,
    );
    expect(texts).toEqual(["d", "e", "f", "g", "h"]);
  });

  it("shows a strided window list at identity", async () => {
    // Indexes 3..7 downsampled to 3 ticks: d, f, h.
    const texts = await visibleTexts(
      liveCategoryChart(loadTestFont(), { tickCount: 3 }),
      LIVE_CATEGORY_LABEL,
    );
    expect(texts).toEqual(["d", "f", "h"]);
  });

  it("shows only the one window tick at identity", async () => {
    // tickCount 1 over indexes 3..7 keeps d; the stride is the window's
    // five indexes, so the next label (i) is outside the plot.
    const texts = await visibleTexts(
      liveCategoryChart(loadTestFont(), { tickCount: 1 }),
      LIVE_CATEGORY_LABEL,
    );
    expect(texts).toEqual(["d"]);
  });

  it("renders labels for a pan when the window holds no index", async () => {
    const element = liveCategoryChart(loadTestFont(), {
      viewportX: [2.2, 2.8],
    });
    expect(await visibleTexts(element, LIVE_CATEGORY_LABEL)).toEqual([]);
    // The covered window [1.9, 3.1] holds c and d.
    expect(
      await visibleTexts(element, LIVE_CATEGORY_LABEL, { all: true }),
    ).toEqual(["c", "d"]);
  });

  it("renders only the labels in the covered window", async () => {
    // The window [2.5, 7.5] plus half a span each side covers indexes
    // 0..10: every label but l.
    expect(
      await visibleTexts(
        liveCategoryChart(loadTestFont()),
        LIVE_CATEGORY_LABEL,
        {
          all: true,
        },
      ),
    ).toEqual("abcdefghijk".split(""));
  });

  it("lays out a 365-category axis from its covered window", async () => {
    const font = loadTestFont();
    const identity = liveCategoryYearChart(font);
    expect(await visibleTexts(identity, LIVE_CATEGORY_LABEL)).toEqual(
      Array.from({ length: 7 }, (_, i) => `D${i + 1}`),
    );
    expect(
      await visibleTexts(identity, LIVE_CATEGORY_LABEL, { all: true }),
    ).toEqual(Array.from({ length: 10 }, (_, i) => `D${i + 1}`));
    // Panned about 22 days: the plot still shows a run of consecutive days
    // (stride 1) past the pan, as it did with the full list.
    const step = (300 - 18) / 6;
    const panned = liveCategoryYearChart(font, { panX: -22 * step });
    const days = (await visibleTexts(panned, LIVE_CATEGORY_LABEL)).map((text) =>
      Number(text.slice(1)),
    );
    expect(days.length).toBeGreaterThanOrEqual(6);
    expect(days[0]).toBeGreaterThanOrEqual(20);
    days.forEach((day, i) => expect(day).toBe(days[0]! + i));
    const rendered = await visibleTexts(panned, LIVE_CATEGORY_LABEL, {
      all: true,
    });
    // The covered window's labels, plus the static window list D1..D7,
    // which the axis measures its labels from.
    expect(rendered.length).toBeLessThanOrEqual(21);
    expect(rendered.slice(0, 7)).toEqual(
      Array.from({ length: 7 }, (_, i) => `D${i + 1}`),
    );
  });

  it("finds labels at the same density after a pan", async () => {
    // The plot shows 5 categories over about 282 px. Panned left by two of
    // them it shows indexes 5..9: f, h, j, at the stride of d, f, h.
    const step = (300 - 18) / 5;
    const texts = await visibleTexts(
      liveCategoryChart(loadTestFont(), { tickCount: 3, panX: -2 * step }),
      LIVE_CATEGORY_LABEL,
    );
    expect(texts).toEqual(["f", "h", "j"]);
  });
});

describe("categorical x under a committed transform", () => {
  // The plot shows 5 categories over about 282 px; d, f, h at 3 ticks.
  const step = (300 - 18) / 5;

  it("keeps the lattice phase for a pan by 1 and 3 bands", async () => {
    const font = loadTestFont();
    expect(
      await visibleTexts(
        liveCategoryChart(font, { tickCount: 3, panX: -step }),
        LIVE_CATEGORY_LABEL,
      ),
    ).toEqual(["f", "h"]);
    expect(
      await visibleTexts(
        liveCategoryChart(font, { tickCount: 3, panX: -3 * step }),
        LIVE_CATEGORY_LABEL,
      ),
    ).toEqual(["h", "j"]);
  });

  it("re-strides a zoom out from d", async () => {
    // x0.5 with the plot's left edge fixed: the window [2.5, 12.5] holds
    // d..l, 3 ticks at stride 4 from d.
    expect(
      await visibleTexts(
        liveCategoryChart(loadTestFont(), {
          tickCount: 3,
          zoomX: 0.5,
          panX: 9,
        }),
        LIVE_CATEGORY_LABEL,
      ),
    ).toEqual(["d", "h", "l"]);
  });
});

describe("fitted category x labels under a live zoom", () => {
  it("keeps labelling multiples of the fitted stride", async () => {
    const font = loadTestFont();
    const formatXLabel = (label: string) => `Category ${label}`;
    const letters = "abcdefghijklmnopqrstuvwxyz";
    const shown = async (zoom: { zoomX?: number; panX?: number }) =>
      (
        await visibleTexts(
          liveCategoryChart(font, { formatXLabel, ...zoom }),
          LIVE_CATEGORY_LABEL,
        )
      ).map((text) => letters.indexOf(text.replace("Category ", "")));
    const identity = await shown({});
    expect(identity.length).toBeGreaterThan(1);
    const stride = identity[1]! - identity[0]!;
    expect(stride).toBeGreaterThan(1);
    const zoomedOut = await shown({ zoomX: 0.5, panX: 9 });
    expect(zoomedOut.length).toBeGreaterThan(1);
    for (const index of zoomedOut) expect(index % stride).toBe(0);
  });
});

describe("categorical y under a live transform and a static viewport.y", () => {
  it("shows the window list at identity", async () => {
    const texts = await visibleTexts(
      liveCategoryYChart(loadTestFont()),
      LIVE_CATEGORY_LABEL,
    );
    expect(texts).toEqual(["d", "e", "f", "g", "h"]);
  });

  it("finds labels past the window after a pan", async () => {
    let bounds: ChartBounds | undefined;
    await visibleTexts(
      liveCategoryYChart(loadTestFont(), {
        onBounds: (value) => (bounds = value),
      }),
      LIVE_CATEGORY_LABEL,
    );
    // Five categories over the plot height; pan up by two of them.
    const step = (bounds!.bottom - bounds!.top) / 5;
    const texts = await visibleTexts(
      liveCategoryYChart(loadTestFont(), { panY: -2 * step }),
      LIVE_CATEGORY_LABEL,
    );
    expect(texts).toEqual(["f", "g", "h", "i", "j"]);
  });

  it("renders only the labels in the covered window", async () => {
    expect(
      await visibleTexts(
        liveCategoryYChart(loadTestFont()),
        LIVE_CATEGORY_LABEL,
        {
          all: true,
        },
      ),
    ).toEqual("abcdefghijk".split(""));
  });
});

describe("categorical y under a committed transform", () => {
  const boundsOf = async () => {
    let bounds: ChartBounds | undefined;
    await visibleTexts(
      liveCategoryYChart(loadTestFont(), {
        tickCount: 3,
        onBounds: (value) => (bounds = value),
      }),
      LIVE_CATEGORY_LABEL,
    );
    return bounds!;
  };

  it("keeps the lattice phase for a pan by 1 band", async () => {
    const bounds = await boundsOf();
    const step = (bounds.bottom - bounds.top) / 5;
    expect(
      await visibleTexts(
        liveCategoryYChart(loadTestFont(), { tickCount: 3, panY: -step }),
        LIVE_CATEGORY_LABEL,
      ),
    ).toEqual(["f", "h"]);
  });

  it("re-strides a zoom out from d, as x does", async () => {
    // x0.5 with the plot's top edge fixed: the window [2.5, 12.5] holds d..l;
    // at the identity window's stride it would show d, f, h, j, l.
    const bounds = await boundsOf();
    expect(
      await visibleTexts(
        liveCategoryYChart(loadTestFont(), {
          tickCount: 3,
          zoomY: 0.5,
          panY: bounds.top / 2,
        }),
        LIVE_CATEGORY_LABEL,
      ),
    ).toEqual(["d", "h", "l"]);
  });
});

describe("linear y under a live transform and a static viewport.y", () => {
  // The label set, in value order: live ticks come from the covered
  // window, so they render in another order than the static chart's.
  const labels = async (options: Parameters<typeof linearYViewportChart>[1]) =>
    (
      await visibleTexts(
        linearYViewportChart(loadTestFont(), options),
        LIVE_CATEGORY_LABEL,
      )
    ).sort((a, b) => Number(a) - Number(b));

  it.each([true, false])(
    "shows the static chart's labels at identity (enableRescaling %s)",
    async (enableRescaling) => {
      const staticLabels = await labels({ live: false, enableRescaling });
      expect(staticLabels.length).toBeGreaterThan(0);
      expect(await labels({ enableRescaling })).toEqual(staticLabels);
    },
  );

  it("shows the static chart's custom labels at identity, with a tick a float step past the top", async () => {
    // On [0, 10], yScale(10) is 3e-14 px above the plot top.
    const options: Parameters<typeof linearYViewportChart>[1] = {
      viewportY: [0, 10],
      customLabels: true,
    };
    const staticLabels = await labels({ ...options, live: false });
    expect(staticLabels).toContain("10");
    expect(await labels(options)).toEqual(staticLabels);
  });

  it("keeps the domain-bottom fit without a viewport", async () => {
    expect(await labels({ viewportY: null })).toEqual([
      "20",
      "40",
      "60",
      "80",
      "100",
    ]);
  });
});

describe("fitted category x labels at the plot ends under a pan", () => {
  it("keeps the gap between the labels the plot shows", async () => {
    // Labels about 47 px wide, 56.4 px apart: a label kept inside the plot
    // at either end can meet its neighbour.
    const font = loadTestFont();
    const formatXLabel = (label: string) => `Categ ${label}`;
    const width = (text: string) =>
      font
        .getGlyphWidths(font.getGlyphIDs(text))
        .reduce((sum, value) => sum + value, 0);
    for (let panX = 0; panX >= -60; panX -= 3) {
      const labels = await drawnTexts(
        liveCategoryChart(font, { formatXLabel, panX }),
        LIVE_CATEGORY_LABEL,
      );
      expect(labels.length, `pan ${panX}`).toBeGreaterThan(2);
      for (let i = 1; i < labels.length; i++) {
        const previous = labels[i - 1]!;
        const gap = labels[i]!.x - (previous.x + width(previous.text));
        expect(gap, `pan ${panX}`).toBeGreaterThanOrEqual(
          CATEGORY_LABEL_GAP - 1e-6,
        );
      }
    }
  });

  it("keeps the labels the plot edge did not move under a zoom out", async () => {
    // Without `viewport.x` the stride is fitted at 1x (every 3rd label,
    // 70.5 px apart), so a zoom out brings the labels closer than the gap.
    // Only a label kept inside the plot at either end hides.
    const font = loadTestFont();
    const formatXLabel = (label: string) => `Categ ${label}`;
    for (const zoomX of [0.7, 0.6]) {
      const labels = await drawnTexts(
        liveCategoryChart(font, { formatXLabel, zoomX, viewportX: null }),
        LIVE_CATEGORY_LABEL,
      );
      expect(labels.length, `zoom ${zoomX}`).toBeGreaterThan(2);
    }
  });
});
