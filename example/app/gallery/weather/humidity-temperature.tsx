/**
 * Humidity and temperature: monthly mean temperature on the left axis and
 * relative humidity on the right axis, each axis in its line's colour.
 *
 * Chart: line with dual y axes. APIs: CartesianChart, Line.
 * `yAxis` takes one entry per axis; each entry names its `yKeys`, and
 * `axisSide: "right"` puts the second scale on the right.
 */
import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { DashPathEffect, useFont } from "react-native-skia";
import { CartesianChart, Line } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { monthlyClimate } from "../../../data/weather/climate";
import { useChartTheme } from "../../../design";
import { formatDegrees } from "../../../gallery/format";
import type { GalleryMeta } from "../../../gallery/meta";
import { lastItem } from "../../../utils/arrays";

export const meta = {
  id: "weather/humidity-temperature",
  title: "Humidity and temperature",
  summary:
    "Monthly mean temperature and relative humidity on two y axes, left and right.",
  section: "weather",
  chartType: "line",
  apis: ["CartesianChart", "Line"],
  features: ["dual-y-axes"],
  themes: ["default", "apple", "material"],
  route: "/gallery/weather/humidity-temperature",
} as const satisfies GalleryMeta;

export default function HumidityTemperature() {
  const { colors, type, space, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const temperatureColor = lastItem(chart.palette.diverging);
  const humidityColor = chart.palette.diverging[0];
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  const series = [
    { label: "Mean temperature (°C)", color: temperatureColor },
    { label: "Relative humidity (%)", color: humidityColor },
  ];

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <View style={[styles.legend, { gap: space.m }]}>
          {series.map((item) => (
            <View
              key={item.label}
              style={[styles.legendItem, { gap: space.xs }]}
            >
              <View style={[styles.swatch, { backgroundColor: item.color }]} />
              <Text style={[type.caption, { color: colors.textMuted }]}>
                {item.label}
              </Text>
            </View>
          ))}
        </View>
        <View style={{ height: 280 }}>
          <CartesianChart
            data={monthlyClimate}
            xKey="label"
            yKeys={["mean", "humidity"]}
            domainPadding={{ left: 12, right: 12, top: 12, bottom: 12 }}
            xAxis={{
              font,
              tickCount: monthlyClimate.length,
              labelColor: chart.axis.labelColor,
              lineColor: chart.grid.color,
              lineWidth: chart.grid.vertical ? chart.grid.width : 0,
              linePathEffect: gridDash,
              formatXLabel: (label) => label.slice(0, 1),
            }}
            yAxis={[
              {
                yKeys: ["mean"],
                font,
                tickCount: 5,
                formatYLabel: (value) => formatDegrees(value),
                labelColor: temperatureColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
              },
              {
                yKeys: ["humidity"],
                font,
                tickValues: [60, 65, 70, 75, 80, 85],
                tickCount: 6,
                axisSide: "right",
                formatYLabel: (value) => `${value}%`,
                labelColor: humidityColor,
                lineWidth: 0,
              },
            ]}
            frame={{
              lineColor: chart.frame.color,
              lineWidth: chart.frame.width,
            }}
          >
            {({ points }) => (
              <>
                <Line
                  points={points.mean}
                  color={temperatureColor}
                  strokeWidth={chart.mark.strokeWidth}
                  curveType={chart.mark.curve}
                />
                <Line
                  points={points.humidity}
                  color={humidityColor}
                  strokeWidth={chart.mark.strokeWidth}
                  curveType={chart.mark.curve}
                />
              </>
            )}
          </CartesianChart>
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: "row", flexWrap: "wrap" },
  legendItem: { flexDirection: "row", alignItems: "center" },
  swatch: { width: 12, height: 3, borderRadius: 1.5 },
});
