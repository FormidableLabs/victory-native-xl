/**
 * Design tokens for the Gallery: the shape of a theme and the scales every
 * theme shares. A theme (see `themes.ts`) fills this shape with values.
 *
 * Charts read these tokens through props victory-native already has
 * (`color`, `xAxis`/`yAxis`/`frame`, `font`, `roundedCorners`, labels).
 */
import type { TextStyle } from "react-native";
import type { CurveType } from "victory-native";

export type ThemeFamily = "default" | "apple" | "material";
export type ColorScheme = "light" | "dark";

/** Semantic colour roles for the screen around a chart. */
export type ColorRoles = {
  /** Screen background. */
  background: string;
  /** Card and sheet background. */
  surface: string;
  /** A quieter surface inside a card (KPI tile, segmented control). */
  surfaceMuted: string;
  /** Card borders and separators. */
  outline: string;
  text: string;
  textMuted: string;
  /** Interactive elements and the first emphasis colour. */
  accent: string;
  /** Text and icons on `accent`. */
  onAccent: string;
  positive: string;
  negative: string;
  warning: string;
};

export type TypeStyle = Pick<
  TextStyle,
  "fontSize" | "fontWeight" | "letterSpacing" | "lineHeight"
>;

export type TypeScale = {
  /** Large numeric callouts (KPI values, live price). */
  display: TypeStyle;
  title: TypeStyle;
  body: TypeStyle;
  caption: TypeStyle;
};

export type ChartTokens = {
  palette: {
    /** Distinct series colours, in order of use. */
    categorical: readonly [string, string, string, string, string, string];
    /** Low → high for one quantity (heatmap cells, intensity). */
    sequential: readonly [string, string, string, string, string];
    /** Negative → neutral → positive; the middle is neutral. */
    diverging: readonly [string, string, string, string, string];
  };
  grid: {
    color: string;
    width: number;
    /** Dash intervals for `<DashPathEffect>`, or null for a solid line. */
    dash: readonly number[] | null;
    /** Whether vertical grid lines (the x axis lines) are drawn. */
    vertical: boolean;
  };
  axis: {
    labelColor: string;
    /** Axis label font size, for `useFont`. */
    fontSize: number;
    tickColor: string;
    tickLength: number;
    tickWidth: number;
  };
  /** The plot frame; width 0 hides it. */
  frame: { color: string; width: number };
  tooltip: { background: string; text: string; border: string };
  selection: {
    color: string;
    /** Opacity for marks that are not selected while something is. */
    dimOpacity: number;
    /** Stroke width of a press or selection indicator line. */
    indicatorWidth: number;
    /** Radius of the active point drawn on a press. */
    pointRadius: number;
  };
  mark: {
    strokeWidth: number;
    /** Corner radius at a bar's value end. */
    barRadius: number;
    pointRadius: number;
    /** Fill opacity for areas under a line. */
    areaOpacity: number;
    curve: CurveType;
  };
};

export type ChartTheme = {
  family: ThemeFamily;
  scheme: ColorScheme;
  /** Display name, for example "Apple-inspired". */
  name: string;
  colors: ColorRoles;
  type: TypeScale;
  space: typeof space;
  radii: { card: number; control: number };
  /** Card border width: 0 for filled cards, > 0 for outlined ones. */
  cardBorderWidth: number;
  chart: ChartTokens;
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const;

export const themeFamilies: readonly ThemeFamily[] = [
  "default",
  "apple",
  "material",
];

export const familyNames: Record<ThemeFamily, string> = {
  default: "Default",
  apple: "Apple-inspired",
  material: "Material-inspired",
};
