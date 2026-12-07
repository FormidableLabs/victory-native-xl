/**
 * Hourly forecast: temperature as a step line, one flat step per hour.
 * Press to read an hour and its chance of rain.
 *
 * Chart: step line. APIs: CartesianChart, Line, useChartPressState.
 * `curveType="step"` centres each step on its hour; the caption above the
 * chart shows the pressed hour's chance of rain.
 */
import * as React from "react";
import { Text, View } from "react-native";
import {
  runOnJS,
  useAnimatedReaction,
  useDerivedValue,
} from "react-native-reanimated";
import { Circle, DashPathEffect, Rect, useFont } from "react-native-skia";
import { CartesianChart, Line, useChartPressState } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { hourlyForecast } from "../../../data/weather/hourly";
import { useChartTheme } from "../../../design";
import { formatDegrees } from "../../../gallery/format";
import type { GalleryMeta } from "../../../gallery/meta";
import { firstItem } from "../../../utils/arrays";

export const meta = {
  id: "weather/hourly-forecast",
  title: "Hourly forecast",
  summary:
    "Temperature for the next 24 hours as a step line, with the chance of rain; press to read an hour.",
  section: "weather",
  chartType: "step-line",
  apis: ["CartesianChart", "Line", "useChartPressState"],
  features: ["press"],
  themes: ["default", "apple", "material"],
  route: "/gallery/weather/hourly-forecast",
} as const satisfies GalleryMeta;

const formatHour = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
const wettest = hourlyForecast.reduce((best, hour) =>
  hour.rainChance > best.rainChance ? hour : best,
);

export default function HourlyForecast() {
  const { colors, type, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const { state, isActive } = useChartPressState({
    x: 0,
    y: { temperature: 0 },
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

  const hour = hourlyForecast[pressed];
  const lineColor = chart.palette.categorical[0];
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {hour
            ? `${formatHour(hour.hour)}, ${hour.rainChance}% chance of rain`
            : `Rain most likely at ${formatHour(wettest.hour)}`}
        </Text>
        <Text
          testID="hourly-forecast-callout"
          style={[type.display, { color: colors.text }]}
        >
          {formatDegrees(
            hour ? hour.temperature : firstItem(hourlyForecast).temperature,
          )}
        </Text>
        <View style={{ height: 240 }}>
          <CartesianChart
            data={hourlyForecast}
            xKey="hour"
            yKeys={["temperature"]}
            domainPadding={{ left: 8, right: 8, top: 16, bottom: 16 }}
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
                yKeys: ["temperature"],
                font,
                tickCount: 4,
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
                <Line
                  points={points.temperature}
                  color={lineColor}
                  strokeWidth={chart.mark.strokeWidth}
                  curveType="step"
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
                      cy={state.y.temperature.position}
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
