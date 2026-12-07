/**
 * The six Gallery themes: Default, Apple-inspired and Material-inspired,
 * each in light and dark.
 *
 * "Inspired by" means tokens and idioms only: Apple-inspired uses
 * quiet axes, horizontal grid lines only, rounded bar ends and large
 * numeric callouts; Material-inspired uses M3-style colour roles, tonal
 * palettes and outlined surfaces. No trademarks, logos or platform assets.
 */
import {
  familyNames,
  space,
  type ChartTheme,
  type ColorScheme,
  type ThemeFamily,
} from "./tokens";

const defaultLight: ChartTheme = {
  family: "default",
  scheme: "light",
  name: familyNames.default,
  colors: {
    background: "#f5f5f5",
    surface: "#ffffff",
    surfaceMuted: "#f4f4f5",
    outline: "#e4e4e7",
    text: "#18181b",
    textMuted: "#6b6b74",
    accent: "#c93a16",
    onAccent: "#ffffff",
    positive: "#15803d",
    negative: "#dc2626",
    warning: "#b45309",
  },
  type: {
    display: { fontSize: 32, fontWeight: "700", letterSpacing: -0.5 },
    title: { fontSize: 18, fontWeight: "700" },
    body: { fontSize: 15, fontWeight: "400", lineHeight: 21 },
    caption: { fontSize: 12, fontWeight: "500" },
  },
  space,
  radii: { card: 12, control: 8 },
  cardBorderWidth: 1,
  chart: {
    palette: {
      categorical: [
        "#f04d21",
        "#2563eb",
        "#16a34a",
        "#9333ea",
        "#0891b2",
        "#a16207",
      ],
      sequential: ["#fde5dc", "#f9b49b", "#f4825b", "#f04d21", "#b8350f"],
      diverging: ["#1d4ed8", "#93c5fd", "#e5e5e5", "#fdba74", "#c2410c"],
    },
    grid: { color: "#e4e4e7", width: 1, dash: [4, 4], vertical: true },
    axis: {
      labelColor: "#52525b",
      fontSize: 12,
      tickColor: "#a1a1aa",
      tickLength: 0,
      tickWidth: 1,
    },
    frame: { color: "#d4d4d8", width: 0 },
    tooltip: { background: "#18181b", text: "#fafafa", border: "#18181b" },
    selection: {
      color: "#f04d21",
      dimOpacity: 0.4,
      indicatorWidth: 1.5,
      pointRadius: 6,
    },
    mark: {
      strokeWidth: 3,
      barRadius: 6,
      pointRadius: 4,
      areaOpacity: 0.25,
      curve: "natural",
    },
  },
};

const defaultDark: ChartTheme = {
  ...defaultLight,
  scheme: "dark",
  colors: {
    background: "#262626",
    surface: "#333333",
    surfaceMuted: "#3f3f46",
    outline: "#52525b",
    text: "#fafafa",
    textMuted: "#b4b4bc",
    accent: "#ff7a52",
    onAccent: "#1c0a04",
    positive: "#4ade80",
    negative: "#f87171",
    warning: "#fbbf24",
  },
  chart: {
    ...defaultLight.chart,
    palette: {
      categorical: [
        "#ff7a52",
        "#60a5fa",
        "#4ade80",
        "#c084fc",
        "#22d3ee",
        "#facc15",
      ],
      sequential: ["#4a1a0c", "#8a2d12", "#d14a22", "#ff7a52", "#ffc2ad"],
      diverging: ["#60a5fa", "#1e3a8a", "#404040", "#9a3412", "#fb923c"],
    },
    grid: { ...defaultLight.chart.grid, color: "#4b4b52" },
    axis: { ...defaultLight.chart.axis, labelColor: "#d4d4d8" },
    frame: { color: "#52525b", width: 0 },
    tooltip: { background: "#fafafa", text: "#18181b", border: "#fafafa" },
    selection: {
      color: "#ff7a52",
      dimOpacity: 0.4,
      indicatorWidth: 1.5,
      pointRadius: 6,
    },
  },
};

// Apple-inspired: grouped backgrounds, system-style colours, quiet axes,
// horizontal grid lines only, fully rounded bar ends.
const appleLight: ChartTheme = {
  family: "apple",
  scheme: "light",
  name: familyNames.apple,
  colors: {
    background: "#f2f2f7",
    surface: "#ffffff",
    surfaceMuted: "#f2f2f7",
    outline: "#d1d1d6",
    text: "#000000",
    textMuted: "#6c6c70",
    accent: "#0066d6",
    onAccent: "#ffffff",
    positive: "#1e7a35",
    negative: "#d70015",
    warning: "#c93400",
  },
  type: {
    display: { fontSize: 34, fontWeight: "700", letterSpacing: 0.4 },
    title: { fontSize: 20, fontWeight: "600", letterSpacing: 0.4 },
    body: { fontSize: 15, fontWeight: "400", lineHeight: 20 },
    caption: { fontSize: 12, fontWeight: "400" },
  },
  space,
  radii: { card: 16, control: 9 },
  cardBorderWidth: 0,
  chart: {
    palette: {
      categorical: [
        "#0066d6",
        "#248a3d",
        "#c93400",
        "#ff2d55",
        "#af52de",
        "#0071a4",
      ],
      sequential: ["#d6e9ff", "#99c8ff", "#5ca7ff", "#007aff", "#0055b3"],
      diverging: ["#0066d6", "#99c8ff", "#e5e5ea", "#ffb3ae", "#d70015"],
    },
    grid: { color: "#e5e5ea", width: 1, dash: null, vertical: false },
    axis: {
      labelColor: "#6c6c70",
      fontSize: 11,
      tickColor: "#c7c7cc",
      tickLength: 0,
      tickWidth: 1,
    },
    frame: { color: "#e5e5ea", width: 0 },
    tooltip: { background: "#ffffff", text: "#000000", border: "#d1d1d6" },
    selection: {
      color: "#0066d6",
      dimOpacity: 0.3,
      indicatorWidth: 1,
      pointRadius: 5,
    },
    mark: {
      strokeWidth: 2.5,
      barRadius: 100,
      pointRadius: 3.5,
      areaOpacity: 0.18,
      curve: "linear",
    },
  },
};

const appleDark: ChartTheme = {
  ...appleLight,
  scheme: "dark",
  colors: {
    background: "#000000",
    surface: "#1c1c1e",
    surfaceMuted: "#2c2c2e",
    outline: "#38383a",
    text: "#ffffff",
    textMuted: "#98989f",
    accent: "#0a84ff",
    onAccent: "#000000",
    positive: "#30d158",
    negative: "#ff453a",
    warning: "#ff9f0a",
  },
  chart: {
    ...appleLight.chart,
    palette: {
      categorical: [
        "#0a84ff",
        "#30d158",
        "#ff9f0a",
        "#ff375f",
        "#bf5af2",
        "#40c8e0",
      ],
      sequential: ["#0a2a52", "#0b4a8f", "#0a6bd6", "#0a84ff", "#7cbcff"],
      diverging: ["#0a84ff", "#0b4a8f", "#3a3a3c", "#7a2620", "#ff453a"],
    },
    grid: { ...appleLight.chart.grid, color: "#38383a" },
    axis: { ...appleLight.chart.axis, labelColor: "#98989f" },
    frame: { color: "#38383a", width: 0 },
    tooltip: { background: "#2c2c2e", text: "#ffffff", border: "#48484a" },
    selection: {
      color: "#0a84ff",
      dimOpacity: 0.3,
      indicatorWidth: 1,
      pointRadius: 5,
    },
  },
};

// Material-inspired: M3-style colour roles from a purple seed, tonal
// palettes, outlined surfaces, solid grid in both directions, an axis frame.
const materialLight: ChartTheme = {
  family: "material",
  scheme: "light",
  name: familyNames.material,
  colors: {
    background: "#fef7ff",
    surface: "#fef7ff",
    surfaceMuted: "#f3edf7",
    outline: "#cac4d0",
    text: "#1d1b20",
    textMuted: "#49454f",
    accent: "#6750a4",
    onAccent: "#ffffff",
    positive: "#386a20",
    negative: "#b3261e",
    warning: "#8b5000",
  },
  type: {
    display: { fontSize: 36, fontWeight: "400", lineHeight: 44 },
    title: { fontSize: 22, fontWeight: "400", lineHeight: 28 },
    body: {
      fontSize: 14,
      fontWeight: "400",
      lineHeight: 20,
      letterSpacing: 0.25,
    },
    caption: { fontSize: 12, fontWeight: "500", letterSpacing: 0.5 },
  },
  space,
  radii: { card: 12, control: 20 },
  cardBorderWidth: 1,
  chart: {
    palette: {
      categorical: [
        "#6750a4",
        "#7d5260",
        "#006a6a",
        "#8b5000",
        "#625b71",
        "#386a20",
      ],
      sequential: ["#eaddff", "#cfbcff", "#9a82db", "#6750a4", "#381e72"],
      diverging: ["#0061a4", "#9ecaff", "#e7e0ec", "#f2b8b5", "#b3261e"],
    },
    grid: { color: "#e7e0ec", width: 1, dash: null, vertical: true },
    axis: {
      labelColor: "#49454f",
      fontSize: 12,
      tickColor: "#79747e",
      tickLength: 4,
      tickWidth: 1,
    },
    frame: { color: "#79747e", width: 1 },
    tooltip: { background: "#322f35", text: "#f5eff7", border: "#322f35" },
    selection: {
      color: "#6750a4",
      dimOpacity: 0.38,
      indicatorWidth: 2,
      pointRadius: 6,
    },
    mark: {
      strokeWidth: 3,
      barRadius: 4,
      pointRadius: 4,
      areaOpacity: 0.3,
      curve: "monotoneX",
    },
  },
};

const materialDark: ChartTheme = {
  ...materialLight,
  scheme: "dark",
  colors: {
    background: "#141218",
    surface: "#141218",
    surfaceMuted: "#211f26",
    outline: "#49454f",
    text: "#e6e0e9",
    textMuted: "#cac4d0",
    accent: "#d0bcff",
    onAccent: "#381e72",
    positive: "#9cd67d",
    negative: "#f2b8b5",
    warning: "#ffb870",
  },
  chart: {
    ...materialLight.chart,
    palette: {
      categorical: [
        "#d0bcff",
        "#efb8c8",
        "#4cdada",
        "#ffb870",
        "#ccc2dc",
        "#9cd67d",
      ],
      sequential: ["#381e72", "#4f378b", "#7f67be", "#b69df8", "#eaddff"],
      diverging: ["#9ecaff", "#00497d", "#36343b", "#8c1d18", "#f2b8b5"],
    },
    grid: { ...materialLight.chart.grid, color: "#36343b" },
    axis: {
      ...materialLight.chart.axis,
      labelColor: "#cac4d0",
      tickColor: "#938f99",
    },
    frame: { color: "#938f99", width: 1 },
    tooltip: { background: "#e6e0e9", text: "#322f35", border: "#e6e0e9" },
    selection: {
      color: "#d0bcff",
      dimOpacity: 0.38,
      indicatorWidth: 2,
      pointRadius: 6,
    },
  },
};

export const themes: Record<ThemeFamily, Record<ColorScheme, ChartTheme>> = {
  default: { light: defaultLight, dark: defaultDark },
  apple: { light: appleLight, dark: appleDark },
  material: { light: materialLight, dark: materialDark },
};

export const getTheme = (family: ThemeFamily, scheme: ColorScheme) =>
  themes[family][scheme];
