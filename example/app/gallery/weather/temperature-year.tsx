/**
 * Temperature this year: the daily low-to-high band over a UTC time axis,
 * with the daily midpoint as a line. Press to read one day.
 *
 * Chart: area range on a time axis. APIs: AreaRange, CartesianChart, Line,
 * useChartPressState. `xAxis.scale: "utc"` places epoch-ms x values in time
 * and picks calendar ticks and month labels.
 */
import * as React from "react";
import { Text, View } from "react-native";
import {
  runOnJS,
  useAnimatedReaction,
  useDerivedValue,
} from "react-native-reanimated";
import { Circle, DashPathEffect, Rect, useFont } from "react-native-skia";
import {
  AreaRange,
  CartesianChart,
  Line,
  useChartPressState,
} from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { dailyTemperature } from "../../../data/weather/daily";
import { useChartTheme } from "../../../design";
import { formatDegrees } from "../../../gallery/format";
import type { GalleryMeta } from "../../../gallery/meta";
import { lastItem } from "../../../utils/arrays";

export const meta = {
  id: "weather/temperature-year",
  title: "Temperature this year",
  summary:
    "Daily low-to-high temperature as a band on a UTC time axis; press to read a day.",
  section: "weather",
  chartType: "area-range",
  apis: ["AreaRange", "CartesianChart", "Line", "useChartPressState"],
  features: ["press", "time-axis"],
  themes: ["default", "apple", "material"],
  route: "/gallery/weather/temperature-year",
} as const satisfies GalleryMeta;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const days = dailyTemperature.map((day) => ({
  ...day,
  mid: Math.round(((day.high + day.low) / 2) * 10) / 10,
}));
const yearHigh = Math.max(...days.map((day) => day.high));
const yearLow = Math.min(...days.map((day) => day.low));

const formatDate = (ms: number) => {
  const date = new Date(ms);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
};

export default function TemperatureYear() {
  const { colors, type, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const { state, isActive } = useChartPressState({
    x: 0,
    y: { high: 0, low: 0, mid: 0 },
  });
  const [pressed, setPressed] = React.useState(-1);

  useAnimatedReaction(
    () => (state.isActive.value ? state.matchedIndex.value : -1),
    (index, previous) => {
      if (index !== previous) runOnJS(setPressed)(index);
    },
  );

  const indicatorWidth = chart.selection.indicatorWidth;
  const indicatorX = useDerivedValue(
    () => state.x.position.value - indicatorWidth / 2,
  );

  const day = days[pressed];
  const warm = lastItem(chart.palette.diverging);
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {day ? formatDate(day.date) : "Year range"}
        </Text>
        <Text
          testID="temperature-year-callout"
          style={[type.display, { color: colors.text }]}
        >
          {day
            ? `${formatDegrees(day.low)} to ${formatDegrees(day.high)}`
            : `${formatDegrees(yearLow)} to ${formatDegrees(yearHigh)}`}
        </Text>
        <View style={{ height: 260 }}>
          <CartesianChart
            data={days}
            xKey="date"
            yKeys={["high", "low", "mid"]}
            domainPadding={{ top: 8, bottom: 8 }}
            chartPressState={state}
            xAxis={{
              font,
              scale: "utc",
              tickCount: 6,
              labelColor: chart.axis.labelColor,
              lineColor: chart.grid.color,
              lineWidth: chart.grid.vertical ? chart.grid.width : 0,
              linePathEffect: gridDash,
            }}
            yAxis={[
              {
                yKeys: ["high", "low", "mid"],
                font,
                tickCount: 5,
                formatYLabel: (value) => formatDegrees(value),
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
              },
            ]}
            frame={{
              lineColor: chart.frame.color,
              lineWidth: chart.frame.width,
            }}
          >
            {({ points, chartBounds }) => (
              <>
                <AreaRange
                  upperPoints={points.high}
                  lowerPoints={points.low}
                  color={warm}
                  opacity={chart.mark.areaOpacity}
                  curveType="monotoneX"
                />
                <Line
                  points={points.mid}
                  color={warm}
                  strokeWidth={chart.mark.strokeWidth / 2}
                  curveType="monotoneX"
                />
                {isActive ? (
                  <>
                    <Rect
                      x={indicatorX}
                      y={chartBounds.top}
                      width={indicatorWidth}
                      height={chartBounds.bottom - chartBounds.top}
                      color={chart.selection.color}
                    />
                    <Circle
                      cx={state.x.position}
                      cy={state.y.high.position}
                      r={chart.selection.pointRadius}
                      color={warm}
                    />
                    <Circle
                      cx={state.x.position}
                      cy={state.y.low.position}
                      r={chart.selection.pointRadius}
                      color={warm}
                    />
                  </>
                ) : null}
              </>
            )}
          </CartesianChart>
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}
