/**
 * Sleep stages: one stacked bar per night (deep, core, REM, awake), with a
 * legend. Press a night to read its stages; the other nights dim.
 *
 * Chart: stacked bar. APIs: CartesianChart, StackedBar, useChartPressState.
 * `barOptions` rounds the top and bottom segments and dims the segments of
 * the nights that are not pressed.
 */
import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import { DashPathEffect, useFont } from "react-native-skia";
import { CartesianChart, StackedBar, useChartPressState } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { SLEEP_STAGES, sleepStages } from "../../../data/health/sleep";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { firstItem } from "../../../utils/arrays";

export const meta = {
  id: "health/sleep-stages",
  title: "Sleep stages",
  summary:
    "Seven nights as stacked bars of deep, core, REM and awake time; press a night to read it.",
  section: "health",
  chartType: "stacked-bar",
  apis: ["CartesianChart", "StackedBar", "useChartPressState"],
  features: ["press", "selection"],
  themes: ["default", "apple", "material"],
  route: "/gallery/health/sleep-stages",
} as const satisfies GalleryMeta;

const STAGE_NAMES = { deep: "Deep", core: "Core", rem: "REM", awake: "Awake" };

const formatDuration = (minutes: number) =>
  `${Math.floor(minutes / 60)}h ${String(Math.round(minutes % 60)).padStart(2, "0")}m`;

const asleep = (night: (typeof sleepStages)[number]) =>
  night.deep + night.core + night.rem;

const averageAsleep =
  sleepStages.reduce((sum, night) => sum + asleep(night), 0) /
  sleepStages.length;

export default function SleepStages() {
  const { colors, type, space, radii, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const { state } = useChartPressState({
    x: firstItem(sleepStages).night,
    y: { deep: 0, core: 0, rem: 0, awake: 0 },
  });
  const [pressed, setPressed] = React.useState(-1);

  useAnimatedReaction(
    () => (state.isActive.value ? state.matchedIndex.value : -1),
    (index, previous) => {
      if (index !== previous) runOnJS(setPressed)(index);
    },
  );

  const night = sleepStages[pressed];
  const stageColors = chart.palette.categorical.slice(0, SLEEP_STAGES.length);
  const radius = Math.min(chart.mark.barRadius, 6);
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {night ? `${night.night}, time asleep` : "Average time asleep"}
        </Text>
        <Text
          testID="sleep-stages-callout"
          style={[type.display, { color: colors.text }]}
        >
          {formatDuration(night ? asleep(night) : averageAsleep)}
        </Text>
        <View style={{ height: 260 }}>
          <CartesianChart
            data={sleepStages}
            xKey="night"
            yKeys={[...SLEEP_STAGES]}
            domain={{ y: [0, 540] }}
            domainPadding={{ left: 24, right: 24 }}
            chartPressState={state}
            xAxis={{
              font,
              tickCount: sleepStages.length,
              labelColor: chart.axis.labelColor,
              lineColor: chart.grid.color,
              lineWidth: chart.grid.vertical ? chart.grid.width : 0,
              linePathEffect: gridDash,
            }}
            yAxis={[
              {
                yKeys: [...SLEEP_STAGES],
                font,
                tickValues: [0, 120, 240, 360, 480],
                formatYLabel: (value) => `${value / 60}h`,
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
              <StackedBar
                points={SLEEP_STAGES.map((stage) => points[stage])}
                chartBounds={chartBounds}
                colors={stageColors}
                innerPadding={0.35}
                barOptions={({ isBottom, isTop, datumIndex }) => ({
                  opacity:
                    pressed < 0 || pressed === datumIndex
                      ? 1
                      : chart.selection.dimOpacity,
                  roundedCorners: isTop
                    ? { topLeft: radius, topRight: radius }
                    : isBottom
                      ? { bottomLeft: radius, bottomRight: radius }
                      : undefined,
                })}
              />
            )}
          </CartesianChart>
        </View>
        <View style={[styles.legend, { gap: space.m }]}>
          {SLEEP_STAGES.map((stage, index) => (
            <View key={stage} style={[styles.legendItem, { gap: space.xs }]}>
              <View
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: Math.min(radii.control, 5),
                  backgroundColor: stageColors[index],
                }}
              />
              <Text style={[type.caption, { color: colors.textMuted }]}>
                {night
                  ? `${STAGE_NAMES[stage]} ${formatDuration(night[stage])}`
                  : STAGE_NAMES[stage]}
              </Text>
            </View>
          ))}
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: "row", flexWrap: "wrap" },
  legendItem: { flexDirection: "row", alignItems: "center" },
});
