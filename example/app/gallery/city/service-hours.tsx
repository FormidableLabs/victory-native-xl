/**
 * Service hours: each rail line's first departure to last arrival as a
 * horizontal range bar, labelled with the hours of service.
 *
 * Chart: range bars. APIs: CartesianChart, HorizontalBar.
 * - `lowerPoints` gives each bar a lower end, so the bar spans
 *   first → last instead of starting at 0.
 * - The label formatter gets `lowerValue` as well as `value`, so a label
 *   can show the span.
 * - Times are hours after midnight; a value above 24 is after midnight the
 *   next day, so a late service stays one bar; the 00:00 grid line marks
 *   midnight.
 */
import * as React from "react";
import { Text, View } from "react-native";
import { DashPathEffect, useFont } from "react-native-skia";
import { CartesianChart, HorizontalBar } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { serviceHours } from "../../../data/city/commute";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";

export const meta = {
  id: "city/service-hours",
  title: "Service hours",
  summary:
    "First to last train on each line as horizontal range bars, labelled with the hours of service.",
  section: "city",
  chartType: "range-bar",
  apis: ["CartesianChart", "HorizontalBar"],
  features: [],
  themes: ["default", "apple", "material"],
  route: "/gallery/city/service-hours",
} as const satisfies GalleryMeta;

/** Room past the latest bar for its label. */
const X_DOMAIN: [number, number] = [4, 31];

const formatClock = (hours: number) => {
  const minutes = Math.round(hours * 60) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
};

/** Short, for the bar labels: "20h15". */
const formatShortSpan = (hours: number) => {
  const minutes = Math.round(hours * 60);
  return `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}`;
};

const formatSpan = (hours: number) => {
  const minutes = Math.round(hours * 60);
  const rest = minutes % 60;
  return rest === 0
    ? `${Math.floor(minutes / 60)} h`
    : `${Math.floor(minutes / 60)} h ${rest} min`;
};

const longest = serviceHours.reduce((best, line) =>
  line.last - line.first > best.last - best.first ? line : best,
);

export default function ServiceHours() {
  const { colors, type, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {`Longest service · ${longest.line} line, ${formatClock(longest.first)}–${formatClock(longest.last)}`}
        </Text>
        <Text
          testID="service-hours-callout"
          style={[type.display, { color: colors.text }]}
        >
          {formatSpan(longest.last - longest.first)}
        </Text>
        <View style={{ height: 280 }}>
          <CartesianChart
            data={serviceHours}
            orientation="horizontal"
            xKey="line"
            yKeys={["first", "last"]}
            domain={{ x: X_DOMAIN }}
            domainPadding={{ top: 20, bottom: 20 }}
            xAxis={{
              font,
              tickValues: [6, 12, 18, 24],
              tickCount: 4,
              formatXLabel: (value) => formatClock(value),
              labelColor: chart.axis.labelColor,
              lineColor: chart.grid.color,
              lineWidth: chart.grid.width,
              linePathEffect: gridDash,
            }}
            yAxis={[
              {
                font,
                tickCount: serviceHours.length,
                labelColor: chart.axis.labelColor,
                lineWidth: 0,
                formatYLabel: (value) => String(value),
              },
            ]}
            frame={{ lineWidth: 0 }}
          >
            {({ points, chartBounds }) => (
              <>
                <HorizontalBar
                  points={points.last}
                  lowerPoints={points.first}
                  chartBounds={chartBounds}
                  innerPadding={0.4}
                  color={chart.palette.categorical[0]}
                  roundedCorners={{
                    topLeft: chart.mark.barRadius,
                    topRight: chart.mark.barRadius,
                    bottomLeft: chart.mark.barRadius,
                    bottomRight: chart.mark.barRadius,
                  }}
                  labels={{
                    position: "right",
                    font,
                    color: colors.textMuted,
                    formatLabel: (value, { lowerValue }) =>
                      formatShortSpan(Number(value) - Number(lowerValue)),
                  }}
                />
              </>
            )}
          </CartesianChart>
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}
