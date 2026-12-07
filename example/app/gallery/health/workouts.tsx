/**
 * Runs: distance against average pace for forty runs. Press near a point to
 * read that run; the nearest point is picked in both directions.
 *
 * Chart: scatter. APIs: CartesianChart, Scatter, useChartPressState.
 * `chartPressConfig.hitMode: "nearest"` matches the closest point, not the
 * closest x category. Longer runs sit to the right; slower
 * runs sit higher.
 */
import * as React from "react";
import { Text, View } from "react-native";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import { Circle, DashPathEffect, useFont } from "react-native-skia";
import { CartesianChart, Scatter, useChartPressState } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { runs } from "../../../data/health/workouts";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";

export const meta = {
  id: "health/workouts",
  title: "Runs",
  summary:
    "Forty runs as a scatter of distance against pace; press near a point to read the run.",
  section: "health",
  chartType: "scatter",
  apis: ["CartesianChart", "Scatter", "useChartPressState"],
  features: ["press"],
  themes: ["default", "apple", "material"],
  route: "/gallery/health/workouts",
} as const satisfies GalleryMeta;

const byDistance = [...runs].sort((a, b) => a.distance - b.distance);

const formatPace = (pace: number) => {
  const minutes = Math.floor(pace);
  const seconds = Math.round((pace - minutes) * 60);
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
};

export default function Workouts() {
  const { colors, type, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const { state, isActive } = useChartPressState({ x: 0, y: { pace: 0 } });
  const [pressed, setPressed] = React.useState(-1);

  useAnimatedReaction(
    () => (state.isActive.value ? state.matchedIndex.value : -1),
    (index, previous) => {
      if (index !== previous) runOnJS(setPressed)(index);
    },
  );

  const run = byDistance[pressed];
  const pointColor = chart.palette.categorical[2];
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;
  const axisLine = {
    labelColor: chart.axis.labelColor,
    lineColor: chart.grid.color,
    lineWidth: chart.grid.width,
    linePathEffect: gridDash,
  };

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {run ? `Run ${run.run}, ${run.heartRate} bpm` : "Forty runs"}
        </Text>
        <Text
          testID="workouts-callout"
          style={[type.display, { color: colors.text }]}
        >
          {run ? `${run.distance} km` : "3–21 km"}
          <Text
            style={[
              type.body,
              { color: colors.textMuted, lineHeight: undefined },
            ]}
          >
            {run ? ` at ${formatPace(run.pace)} /km` : ""}
          </Text>
        </Text>
        <View style={{ height: 280 }}>
          <CartesianChart
            data={byDistance}
            xKey="distance"
            yKeys={["pace"]}
            domainPadding={16}
            chartPressState={state}
            chartPressConfig={{ hitMode: "nearest" }}
            xAxis={{
              ...axisLine,
              font,
              tickCount: 5,
              lineWidth: chart.grid.vertical ? chart.grid.width : 0,
              formatXLabel: (value) => `${value} km`,
            }}
            yAxis={[
              {
                ...axisLine,
                yKeys: ["pace"],
                font,
                tickCount: 5,
                formatYLabel: (value) => formatPace(value),
              },
            ]}
            frame={{
              lineColor: chart.frame.color,
              lineWidth: chart.frame.width,
            }}
          >
            {({ points }) => (
              <>
                <Scatter
                  points={points.pace}
                  radius={chart.mark.pointRadius + 1}
                  color={pointColor}
                  opacity={isActive ? chart.selection.dimOpacity : 0.85}
                />
                {isActive ? (
                  <Circle
                    cx={state.x.position}
                    cy={state.y.pace.position}
                    r={chart.selection.pointRadius + 2}
                    color={pointColor}
                  />
                ) : null}
              </>
            )}
          </CartesianChart>
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}
