/**
 * The docs page for each API a Gallery example uses. An API with no page
 * here shows as plain code. A wrong path fails the docs build (broken link).
 */
const API_DOCS: Record<string, string> = {
  Area: "/docs/cartesian/area",
  AreaRange: "/docs/cartesian/area/area-range",
  Bar: "/docs/cartesian/bar",
  BarGroup: "/docs/cartesian/bar/bar-group",
  Candlestick: "/docs/cartesian/candlestick",
  CandlestickGeometry: "/docs/cartesian/candlestick/use-candlestick-paths",
  CandlestickOptionsFn: "/docs/cartesian/candlestick#candlestickoptionsfn",
  CartesianChart: "/docs/cartesian/cartesian-chart",
  CartesianChartRef: "/docs/cartesian/cartesian-chart",
  ChartBounds: "/docs/cartesian/cartesian-chart",
  ChartPressState: "/docs/cartesian/chart-gestures",
  ChartTransformConfig: "/docs/pan-zoom",
  ChartTransformState: "/docs/pan-zoom",
  HorizontalBar: "/docs/cartesian/bar/horizontal-bar",
  Line: "/docs/cartesian/line",
  PathPoint: "/docs/cartesian/line/use-line-path",
  Pie: "/docs/polar/pie/pie-charts",
  PolarChart: "/docs/polar/polar-chart",
  Scatter: "/docs/cartesian/scatter",
  StackedArea: "/docs/cartesian/area/stacked-area",
  StackedBar: "/docs/cartesian/bar/stacked-bar",
  binData: "/docs/cartesian/guides/histogram",
  buildLinePath: "/docs/cartesian/line/use-line-path",
  getCandlestickGeometry:
    "/docs/cartesian/candlestick/use-candlestick-paths#getcandlestickgeometry",
  getTransformComponents: "/docs/pan-zoom",
  useChartFollowState: "/docs/pan-zoom",
  useChartPressState: "/docs/cartesian/chart-gestures",
  useChartTransformState: "/docs/pan-zoom",
  usePolarPressState: "/docs/polar/polar-chart",
};

export function apiDocsPath(api: string): string | undefined {
  return API_DOCS[api];
}

const CHART_TYPE_NAMES: Record<string, string> = {
  kpi: "KPI tiles",
  ohlc: "OHLC",
};

/** A manifest chart type such as `area-range` as words: "Area range". */
export function chartTypeName(chartType: string): string {
  const name = CHART_TYPE_NAMES[chartType] ?? chartType.replace(/-/g, " ");
  return name.charAt(0).toUpperCase() + name.slice(1);
}
