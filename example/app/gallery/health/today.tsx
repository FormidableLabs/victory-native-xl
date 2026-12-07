/**
 * Today: four KPI tiles, each with the latest value, the change over the
 * week, and a seven-day sparkline.
 *
 * Chart: KPI tiles with sparklines. APIs: CartesianChart, Area, Line.
 * A sparkline is a `CartesianChart` with no `xAxis`, a `yAxis` with
 * `lineWidth: 0` (without it the chart draws a default y grid) and no frame.
 */
import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Area, CartesianChart, Line } from "victory-native";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { vitals } from "../../../data/health/vitals";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { firstItem, itemAt, lastItem } from "../../../utils/arrays";

export const meta = {
  id: "health/today",
  title: "Today",
  summary:
    "Four KPI tiles with the latest value, the weekly change and a seven-day sparkline.",
  section: "health",
  chartType: "kpi",
  apis: ["Area", "CartesianChart", "Line"],
  features: ["small-multiples"],
  themes: ["default", "apple", "material"],
  route: "/gallery/health/today",
} as const satisfies GalleryMeta;

const formatValue = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(1);

export default function Today() {
  const { colors, type, space, radii, chart } = useChartTheme();

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <View style={[styles.grid, { gap: space.m }]}>
        {vitals.map((vital, index) => {
          const first = firstItem(vital.trend).value;
          const last = lastItem(vital.trend).value;
          const change = last - first;
          const color = itemAt(chart.palette.categorical, index);
          return (
            <GalleryCard
              key={vital.id}
              testID={`today-tile-${vital.id}`}
              style={styles.tile}
            >
              <Text
                numberOfLines={1}
                style={[type.caption, { color: colors.textMuted }]}
              >
                {vital.label}
              </Text>
              <Text style={[type.display, { color: colors.text }]}>
                {formatValue(last)}
                <Text
                  style={[
                    type.caption,
                    { color: colors.textMuted, lineHeight: undefined },
                  ]}
                >
                  {` ${vital.unit}`}
                </Text>
              </Text>
              <Text
                style={[
                  type.caption,
                  {
                    alignSelf: "flex-start",
                    color: colors.text,
                    backgroundColor: colors.surfaceMuted,
                    borderRadius: radii.control,
                    paddingHorizontal: space.s,
                    paddingVertical: 2,
                    overflow: "hidden",
                  },
                ]}
              >
                {`${change >= 0 ? "+" : "−"}${formatValue(Math.abs(change))} this week`}
              </Text>
              <View style={{ height: 48 }}>
                <CartesianChart
                  data={vital.trend}
                  xKey="day"
                  yKeys={["value"]}
                  domainPadding={{ top: 4, bottom: 4 }}
                  yAxis={[{ lineWidth: 0 }]}
                  frame={{ lineWidth: 0 }}
                >
                  {({ points, chartBounds }) => (
                    <>
                      <Area
                        points={points.value}
                        y0={chartBounds.bottom}
                        color={color}
                        opacity={chart.mark.areaOpacity}
                        curveType={chart.mark.curve}
                      />
                      <Line
                        points={points.value}
                        color={color}
                        strokeWidth={chart.mark.strokeWidth}
                        curveType={chart.mark.curve}
                      />
                    </>
                  )}
                </CartesianChart>
              </View>
            </GalleryCard>
          );
        })}
      </View>
    </GalleryScreen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap" },
  tile: { flexBasis: "45%", flexGrow: 1 },
});
