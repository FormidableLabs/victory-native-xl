/**
 * The `meta` object every Gallery example exports. `yarn workspace example
 * gallery:manifest` reads these objects (they must be plain literals) and
 * writes `example/gallery.manifest.json` and `example/llms.txt`;
 * `yarn check:gallery` fails when those files drift from the examples.
 */
import type { ThemeFamily } from "../design";
import type sections from "./sections.json";

export type GallerySectionId = (typeof sections)[number]["id"];

export type GalleryChartType =
  | "line"
  | "area"
  | "area-range"
  | "stacked-area"
  | "bar"
  | "bar-group"
  | "stacked-bar"
  | "horizontal-bar"
  | "candlestick"
  | "scatter"
  | "pie"
  | "donut"
  | "step-line"
  | "sparkline"
  | "kpi"
  | "dashboard"
  | "ohlc"
  | "histogram"
  | "gauge"
  | "heatmap"
  | "dot-plot"
  | "bullet"
  | "range-bar";

export type GalleryFeature =
  | "press"
  | "tooltip"
  | "selection"
  | "pan-zoom"
  | "animate"
  | "fixed-geometry"
  | "streaming"
  | "sliding-window"
  | "dual-y-axes"
  | "reference-line"
  | "time-axis"
  | "small-multiples"
  | "crosshair"
  | "synced-charts"
  | "momentum"
  | "snap"
  | "rubber-band"
  | "set-viewport"
  | "hover"
  | "indicators"
  | "select-on-release"
  | "hit-target"
  | "log-scale"
  | "shader"
  | "data-morph";

export type GalleryMeta = {
  /** `<section>/<file name without .tsx>`. */
  id: string;
  title: string;
  /** One line: what the example shows. */
  summary: string;
  section: GallerySectionId;
  chartType: GalleryChartType;
  /** Every name the file imports from "victory-native", sorted. */
  apis: readonly string[];
  features: readonly GalleryFeature[];
  themes: readonly ThemeFamily[];
  /** `/gallery/<section>/<file name without .tsx>`. */
  route: string;
};

/** The shape of `example/gallery.manifest.json`. */
export type GalleryManifest = {
  sections: {
    id: GallerySectionId;
    title: string;
    summary: string;
    examples: (GalleryMeta & { file: string })[];
  }[];
};
