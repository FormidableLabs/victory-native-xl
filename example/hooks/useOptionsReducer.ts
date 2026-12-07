import type { AxisLabelPosition, AxisScales } from "lib/src/types";
import type { CurveType, XAxisSide, YAxisSide } from "victory-native";
import { appColors } from "../consts/colors";

type ChartColors = {
  stroke: string;
  xLine: string;
  yLine: string;
  frameLine: string;
  xLabel: string;
  yLabel: string;
  scatter: string;
  line?: string;
};

type State = {
  strokeWidth: number;
  xLabelOffset: number;
  yLabelOffset: number;
  chartPadding: number;
  fontSize: number;
  yTickCount: number;
  xTickCount: number;
  xAxisSide: XAxisSide;
  yAxisSide: YAxisSide;
  axisScales: AxisScales;
  scatterRadius: number;
  xAxisLabelPosition: AxisLabelPosition;
  yAxisLabelPosition: AxisLabelPosition;
  colors: ChartColors;
  domainPadding: number;
  curveType: CurveType;
  customXLabel: string | undefined;
  customYLabel: string | undefined;
  xAxisValues: string | undefined;
  yAxisValues: string | undefined;
};

type Action =
  | { type: "SET_STROKE_WIDTH"; payload: number }
  | { type: "SET_X_LABEL_OFFSET"; payload: number }
  | { type: "SET_Y_LABEL_OFFSET"; payload: number }
  | { type: "SET_CHART_PADDING"; payload: number }
  | { type: "SET_FONT_SIZE"; payload: number }
  | { type: "SET_Y_TICK_COUNT"; payload: number }
  | { type: "SET_X_TICK_COUNT"; payload: number }
  | { type: "SET_X_AXIS_SIDE"; payload: XAxisSide }
  | { type: "SET_Y_AXIS_SIDE"; payload: YAxisSide }
  | { type: "SET_AXIS_SCALE"; payload: AxisScales }
  | { type: "SET_SCATTER_RADIUS"; payload: number }
  | { type: "SET_X_AXIS_LABEL_POSITION"; payload: AxisLabelPosition }
  | { type: "SET_Y_AXIS_LABEL_POSITION"; payload: AxisLabelPosition }
  | { type: "SET_COLORS"; payload: Partial<ChartColors> }
  | { type: "SET_DOMAIN_PADDING"; payload: number }
  | { type: "SET_CURVE_TYPE"; payload: CurveType }
  | { type: "SET_X_LABEL"; payload: string }
  | { type: "SET_Y_LABEL"; payload: string }
  | { type: "SET_X_AXIS_VALUES"; payload: string | undefined }
  | { type: "SET_Y_AXIS_VALUES"; payload: string | undefined };

export const optionsReducer = (state: State, action: Action): State => {
  switch (action.type) {
    case "SET_STROKE_WIDTH":
      return { ...state, strokeWidth: action.payload };
    case "SET_X_LABEL_OFFSET":
      return { ...state, xLabelOffset: action.payload };
    case "SET_Y_LABEL_OFFSET":
      return { ...state, yLabelOffset: action.payload };
    case "SET_CHART_PADDING":
      return { ...state, chartPadding: action.payload };
    case "SET_FONT_SIZE":
      return { ...state, fontSize: action.payload };
    case "SET_Y_TICK_COUNT":
      return { ...state, yTickCount: action.payload };
    case "SET_X_TICK_COUNT":
      return { ...state, xTickCount: action.payload };
    case "SET_X_AXIS_SIDE":
      return { ...state, xAxisSide: action.payload };
    case "SET_Y_AXIS_SIDE":
      return { ...state, yAxisSide: action.payload };
    case "SET_AXIS_SCALE":
      return { ...state, axisScales: action.payload };
    case "SET_SCATTER_RADIUS":
      return { ...state, scatterRadius: action.payload };
    case "SET_X_AXIS_LABEL_POSITION":
      return { ...state, xAxisLabelPosition: action.payload };
    case "SET_Y_AXIS_LABEL_POSITION":
      return { ...state, yAxisLabelPosition: action.payload };
    case "SET_COLORS":
      return { ...state, colors: { ...state.colors, ...action.payload } };
    case "SET_DOMAIN_PADDING":
      return { ...state, domainPadding: action.payload };
    case "SET_CURVE_TYPE":
      return { ...state, curveType: action.payload };
    case "SET_X_LABEL":
      return { ...state, customXLabel: action.payload };
    case "SET_Y_LABEL":
      return { ...state, customYLabel: action.payload };
    case "SET_X_AXIS_VALUES":
      return { ...state, xAxisValues: action.payload };
    case "SET_Y_AXIS_VALUES":
      return { ...state, yAxisValues: action.payload };

    default:
      throw new Error(`Unhandled action type`);
  }
};

export const optionsInitialState: State = {
  strokeWidth: 1,
  xLabelOffset: 4,
  yLabelOffset: 4,
  chartPadding: 4,
  fontSize: 12,
  yTickCount: 5,
  xTickCount: 5,
  scatterRadius: 7,
  xAxisSide: "bottom",
  yAxisSide: "left",
  axisScales: {
    yAxisScale: "linear",
  },
  xAxisLabelPosition: "outset",
  yAxisLabelPosition: "outset",
  colors: {
    stroke: "#71717a",
    xLine: "#ffffff",
    yLine: "#ddfa55",
    frameLine: "#aaa",
    xLabel: appColors.text.light,
    yLabel: appColors.text.light,
    scatter: "#a78bfa",
  },
  domainPadding: 0,
  curveType: "linear",
  customXLabel: undefined,
  customYLabel: undefined,
  xAxisValues: undefined,
  yAxisValues: undefined,
};
