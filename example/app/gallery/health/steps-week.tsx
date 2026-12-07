/**
 * Steps this week: daily steps as rounded bars against a dashed goal line.
 * Press a bar to read that day; release to read the weekly average.
 *
 * Chart: bar. APIs: CartesianChart, Bar, useChartPressState.
 * The goal line is drawn in the render function from `yScale`; the pressed
 * bar is a second `<Bar>` with one point; both bars set `barCount` so
 * they share one width.
 */
import * as React from "react";
import { Text, View } from "react-native";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import {
  DashPathEffect,
  Line,
  Text as SkiaText,
  useFont,
  vec,
} from "react-native-skia";
import { Bar, CartesianChart, useChartPressState } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { STEP_GOAL, weekSteps } from "../../../data/health/steps";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { firstItem } from "../../../utils/arrays";

export const meta = {
  id: "health/steps-week",
  title: "Steps this week",
  summary:
    "Daily steps as rounded bars with a goal line; press a bar to read the day.",
  section: "health",
  chartType: "bar",
  apis: ["Bar", "CartesianChart", "useChartPressState"],
  features: ["press", "reference-line"],
  themes: ["default", "apple", "material"],
  route: "/gallery/health/steps-week",
} as const satisfies GalleryMeta;

const average = Math.round(
  weekSteps.reduce((sum, day) => sum + day.steps, 0) / weekSteps.length,
);
const yMax =
  Math.ceil(Math.max(STEP_GOAL, ...weekSteps.map((d) => d.steps)) / 2_000) *
  2_000;

const formatSteps = (value: number) =>
  String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

export default function StepsWeek() {
  const theme = useChartTheme();
  const { colors, type, chart } = theme;
  const font = useFont(inter, chart.axis.fontSize);
  const { state } = useChartPressState({
    x: firstItem(weekSteps).weekday,
    y: { steps: 0 },
  });
  const [pressed, setPressed] = React.useState(-1);

  useAnimatedReaction(
    () => (state.isActive.value ? state.matchedIndex.value : -1),
    (index, previous) => {
      if (index !== previous) runOnJS(setPressed)(index);
    },
  );

  const day = weekSteps[pressed];
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {day ? day.weekday : "Daily average"}
        </Text>
        <Text
          testID="steps-week-callout"
          style={[type.display, { color: colors.text }]}
        >
          {formatSteps(day ? day.steps : average)}
          <Text
            style={[
              type.body,
              { color: colors.textMuted, lineHeight: undefined },
            ]}
          >
            {" "}
            steps
          </Text>
        </Text>
        <View style={{ height: 260 }}>
          <CartesianChart
            data={weekSteps}
            xKey="weekday"
            yKeys={["steps"]}
            domain={{ y: [0, yMax] }}
            domainPadding={{ left: 24, right: 24 }}
            chartPressState={state}
            xAxis={{
              font,
              tickCount: weekSteps.length,
              labelColor: chart.axis.labelColor,
              lineColor: chart.grid.color,
              lineWidth: chart.grid.vertical ? chart.grid.width : 0,
              tickColor: chart.axis.tickColor,
              tickWidth: chart.axis.tickWidth,
            }}
            yAxis={[
              {
                yKeys: ["steps"],
                font,
                tickCount: 4,
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
                formatYLabel: (value) =>
                  value >= 1_000
                    ? `${Math.round(value / 1_000)}k`
                    : String(value),
              },
            ]}
            frame={{
              lineColor: chart.frame.color,
              lineWidth: chart.frame.width,
            }}
          >
            {({ points, chartBounds, yScale }) => {
              const goalY = yScale(STEP_GOAL);
              const pressedPoint = points.steps[pressed];
              return (
                <>
                  <Bar
                    points={points.steps}
                    barCount={points.steps.length}
                    chartBounds={chartBounds}
                    color={chart.palette.categorical[0]}
                    opacity={pressedPoint ? chart.selection.dimOpacity : 1}
                    innerPadding={0.4}
                    roundedCorners={{
                      topLeft: chart.mark.barRadius,
                      topRight: chart.mark.barRadius,
                    }}
                    animate={{ type: "timing", duration: 300 }}
                  />
                  {pressedPoint ? (
                    <Bar
                      points={[pressedPoint]}
                      barCount={points.steps.length}
                      chartBounds={chartBounds}
                      color={chart.palette.categorical[0]}
                      innerPadding={0.4}
                      roundedCorners={{
                        topLeft: chart.mark.barRadius,
                        topRight: chart.mark.barRadius,
                      }}
                    />
                  ) : null}
                  <Line
                    p1={vec(chartBounds.left, goalY)}
                    p2={vec(chartBounds.right, goalY)}
                    color={colors.positive}
                    strokeWidth={chart.selection.indicatorWidth}
                  >
                    <DashPathEffect intervals={[6, 4]} />
                  </Line>
                  {font ? (
                    <SkiaText
                      x={chartBounds.right - font.measureText("Goal").width}
                      y={goalY - 4}
                      text="Goal"
                      font={font}
                      color={colors.positive}
                    />
                  ) : null}
                </>
              );
            }}
          </CartesianChart>
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}
