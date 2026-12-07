/**
 * Ridership targets: each line's weekday trips against its quarterly
 * target as bullet bars. Grey bands mark poor, fair and good; the thin bar
 * is the actual figure; the tick is the target.
 *
 * Chart: bullet bars. APIs: CartesianChart, HorizontalBar.
 * - The three bands are three `HorizontalBar`s. Fair and good are range
 *   bars: `lowerPoints` starts each one where the band before it ends.
 * - The actual bar is a fourth `HorizontalBar` with a larger
 *   `innerPadding`, so it is thinner than the bands.
 * - The target ticks are lines drawn in the render function at each
 *   target's point.
 */
import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Line, useFont, vec } from "react-native-skia";
import { CartesianChart, HorizontalBar } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { lineReports } from "../../../data/city/transit";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";

export const meta = {
  id: "city/ridership-targets",
  title: "Ridership targets",
  summary:
    "Each line's weekday trips against its target as bullet bars with poor, fair and good bands.",
  section: "city",
  chartType: "bullet",
  apis: ["CartesianChart", "HorizontalBar"],
  features: ["reference-line"],
  themes: ["default", "apple", "material"],
  route: "/gallery/city/ridership-targets",
} as const satisfies GalleryMeta;

// 40k between ticks: at 20k, a phone-width plot clamps the last label
// into its neighbour. `tickCount` alone is a hint that d3 rounds back to
// 20k, so the values are given.
const X_STEP = 40;
const xMax =
  Math.ceil(Math.max(...lineReports.map((r) => r.max)) / X_STEP) * X_STEP;
const xTicks = Array.from(
  { length: xMax / X_STEP + 1 },
  (_, index) => index * X_STEP,
);
const onTarget = lineReports.filter((r) => r.actual >= r.target).length;
const BAND_PADDING = 0.2;
const ACTUAL_PADDING = 0.7;

export default function RidershipTargets() {
  const { colors, type, space, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const bands = [
    { key: "poor", lower: undefined, label: "Poor", opacity: 0.3 },
    { key: "fair", lower: "poor", label: "Fair", opacity: 0.18 },
    { key: "max", lower: "fair", label: "Good", opacity: 0.08 },
  ] as const;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          Lines on target this quarter
        </Text>
        <Text
          testID="ridership-targets-callout"
          style={[type.display, { color: colors.text }]}
        >
          {`${onTarget} of ${lineReports.length}`}
        </Text>
        <View style={{ height: 300 }}>
          <CartesianChart
            data={lineReports}
            orientation="horizontal"
            xKey="line"
            yKeys={["poor", "fair", "max", "actual", "target"]}
            domain={{ x: [0, xMax] }}
            domainPadding={{ top: 20, bottom: 20 }}
            xAxis={{
              font,
              tickValues: xTicks,
              tickCount: xTicks.length,
              formatXLabel: (value) => (value === 0 ? "0" : `${value}k`),
              labelColor: chart.axis.labelColor,
              lineWidth: 0,
            }}
            yAxis={[
              {
                font,
                tickCount: lineReports.length,
                labelColor: chart.axis.labelColor,
                lineWidth: 0,
                formatYLabel: (value) => String(value),
              },
            ]}
            frame={{ lineWidth: 0 }}
          >
            {({ points, chartBounds }) => {
              // The bands' thickness in the point layout: the plot length
              // over the gaps between categories, less the padding.
              const bandThickness =
                ((1 - BAND_PADDING) * (chartBounds.bottom - chartBounds.top)) /
                (lineReports.length - 1);
              const tickHalf = bandThickness / 2 - 2;
              return (
                <>
                  {bands.map((band) => (
                    <HorizontalBar
                      key={band.key}
                      points={points[band.key]}
                      lowerPoints={band.lower && points[band.lower]}
                      chartBounds={chartBounds}
                      innerPadding={BAND_PADDING}
                      color={colors.text}
                      opacity={band.opacity}
                    />
                  ))}
                  <HorizontalBar
                    points={points.actual}
                    chartBounds={chartBounds}
                    innerPadding={ACTUAL_PADDING}
                    color={chart.palette.categorical[0]}
                  />
                  {points.target.map((target) =>
                    target.y == null ? null : (
                      <Line
                        key={String(target.xValue)}
                        p1={vec(target.x, target.y - tickHalf)}
                        p2={vec(target.x, target.y + tickHalf)}
                        color={colors.text}
                        strokeWidth={3}
                      />
                    ),
                  )}
                </>
              );
            }}
          </CartesianChart>
        </View>
        <View style={[styles.row, { gap: space.m }]}>
          {bands.map((band) => (
            <View key={band.key} style={[styles.row, { gap: space.xs }]}>
              <View
                style={[
                  styles.swatch,
                  { backgroundColor: colors.text, opacity: band.opacity },
                ]}
              />
              <Text style={[type.caption, { color: colors.textMuted }]}>
                {band.label}
              </Text>
            </View>
          ))}
          <View style={[styles.row, { gap: space.xs }]}>
            <View
              style={[
                styles.actual,
                { backgroundColor: chart.palette.categorical[0] },
              ]}
            />
            <Text style={[type.caption, { color: colors.textMuted }]}>
              Actual
            </Text>
          </View>
          <View style={[styles.row, { gap: space.xs }]}>
            <View style={[styles.tick, { backgroundColor: colors.text }]} />
            <Text style={[type.caption, { color: colors.textMuted }]}>
              Target
            </Text>
          </View>
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  swatch: { width: 12, height: 12 },
  actual: { width: 12, height: 4 },
  tick: { width: 3, height: 12 },
});
