/**
 * Heart rate today: the hourly minimum-to-maximum band behind the hourly
 * average. Press to read one hour; the evening run stands out.
 *
 * Chart: area range with a line. APIs: CartesianChart, AreaRange, Line,
 * useChartPressState. The press indicator and point read the press state's
 * shared values directly, so they move on the UI thread.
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
import {
  hourlyHeartRate,
  restingHeartRate,
} from "../../../data/health/heartRate";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";

export const meta = {
  id: "health/heart-rate-day",
  title: "Heart rate today",
  summary:
    "Hourly heart-rate range as a band behind the average line; press to read an hour.",
  section: "health",
  chartType: "area-range",
  apis: ["AreaRange", "CartesianChart", "Line", "useChartPressState"],
  features: ["press"],
  themes: ["default", "apple", "material"],
  route: "/gallery/health/heart-rate-day",
} as const satisfies GalleryMeta;

const formatHour = (hour: number) => `${String(hour).padStart(2, "0")}:00`;

export default function HeartRateDay() {
  const { colors, type, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const { state, isActive } = useChartPressState({
    x: 0,
    y: { avg: 0, min: 0, max: 0 },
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

  const hour = hourlyHeartRate[pressed];
  const lineColor = chart.palette.categorical[1];
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {hour ? formatHour(hour.hour) : "Resting"}
        </Text>
        <Text
          testID="heart-rate-day-callout"
          style={[type.display, { color: colors.text }]}
        >
          {hour ? `${hour.min}–${hour.max}` : restingHeartRate}
          <Text
            style={[
              type.body,
              { color: colors.textMuted, lineHeight: undefined },
            ]}
          >
            {" "}
            bpm
          </Text>
        </Text>
        <View style={{ height: 260 }}>
          <CartesianChart
            data={hourlyHeartRate}
            xKey="hour"
            yKeys={["avg", "min", "max"]}
            domainPadding={{ top: 12, bottom: 12 }}
            chartPressState={state}
            xAxis={{
              font,
              tickValues: [0, 6, 12, 18, 23],
              formatXLabel: (value) => formatHour(value),
              labelColor: chart.axis.labelColor,
              lineColor: chart.grid.color,
              lineWidth: chart.grid.vertical ? chart.grid.width : 0,
              linePathEffect: gridDash,
            }}
            yAxis={[
              {
                yKeys: ["avg", "min", "max"],
                font,
                tickCount: 4,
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
                  upperPoints={points.max}
                  lowerPoints={points.min}
                  color={lineColor}
                  opacity={chart.mark.areaOpacity}
                  curveType={chart.mark.curve}
                />
                <Line
                  points={points.avg}
                  color={lineColor}
                  strokeWidth={chart.mark.strokeWidth}
                  curveType={chart.mark.curve}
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
                      cy={state.y.avg.position}
                      r={chart.selection.pointRadius}
                      color={lineColor}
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
