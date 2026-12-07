/**
 * Travel times: door-to-door minutes by car and by transit to eight
 * destinations at 8 am, as a dot plot. A line joins each pair of dots, so
 * the gap is the time one mode saves.
 *
 * Chart: dot plot. APIs: CartesianChart, Scatter.
 * - A horizontal chart puts the destinations on screen y, so long names
 *   fit. Each `Scatter` draws one mode's dots.
 * - The joining lines are drawn in the render function from the two
 *   series' `points`.
 */
import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { DashPathEffect, Line, useFont, vec } from "react-native-skia";
import { CartesianChart, Scatter } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { travelTimes } from "../../../data/city/commute";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";

export const meta = {
  id: "city/travel-times",
  title: "Travel times",
  summary:
    "Minutes by car and by transit to eight destinations as a dot plot, each pair joined by a line.",
  section: "city",
  chartType: "dot-plot",
  apis: ["CartesianChart", "Scatter"],
  features: [],
  themes: ["default", "apple", "material"],
  route: "/gallery/city/travel-times",
} as const satisfies GalleryMeta;

const xMax =
  Math.ceil(Math.max(...travelTimes.flatMap((t) => [t.car, t.transit])) / 10) *
  10;
const transitFaster = travelTimes.filter((t) => t.transit < t.car).length;

export default function TravelTimes() {
  const { colors, type, space, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const carColor = chart.palette.categorical[1];
  const transitColor = chart.palette.categorical[0];
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          Transit is faster
        </Text>
        <Text
          testID="travel-times-callout"
          style={[type.display, { color: colors.text }]}
        >
          {`${transitFaster} of ${travelTimes.length}`}
          <Text
            style={[
              type.body,
              { color: colors.textMuted, lineHeight: undefined },
            ]}
          >
            {" "}
            destinations
          </Text>
        </Text>
        <View style={{ height: 320 }}>
          <CartesianChart
            data={travelTimes}
            orientation="horizontal"
            xKey="route"
            yKeys={["car", "transit"]}
            domain={{ x: [0, xMax] }}
            domainPadding={{ top: 16, bottom: 16, right: 8 }}
            xAxis={{
              font,
              tickCount: xMax / 10 + 1,
              formatXLabel: (value) => `${value}`,
              labelColor: chart.axis.labelColor,
              lineColor: chart.grid.color,
              lineWidth: chart.grid.width,
              linePathEffect: gridDash,
            }}
            yAxis={[
              {
                font,
                tickCount: travelTimes.length,
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                formatYLabel: (value) => String(value),
              },
            ]}
            frame={{ lineWidth: 0 }}
          >
            {({ points }) => (
              <>
                {points.car.map((car, index) => {
                  const transit = points.transit[index];
                  if (!transit || car.y == null || transit.y == null) {
                    return null;
                  }
                  return (
                    <Line
                      key={String(car.xValue)}
                      p1={vec(car.x, car.y)}
                      p2={vec(transit.x, transit.y)}
                      color={colors.textMuted}
                      strokeWidth={2}
                    />
                  );
                })}
                <Scatter points={points.car} radius={6} color={carColor} />
                <Scatter
                  points={points.transit}
                  radius={6}
                  color={transitColor}
                />
              </>
            )}
          </CartesianChart>
        </View>
        <View style={[styles.row, { gap: space.m }]}>
          {[
            { label: "Car", color: carColor },
            { label: "Transit", color: transitColor },
          ].map((item) => (
            <View key={item.label} style={[styles.row, { gap: space.xs }]}>
              <View style={[styles.dot, { backgroundColor: item.color }]} />
              <Text style={[type.caption, { color: colors.textMuted }]}>
                {item.label}
              </Text>
            </View>
          ))}
          <Text style={[type.caption, { color: colors.textMuted }]}>
            Minutes, door to door
          </Text>
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
