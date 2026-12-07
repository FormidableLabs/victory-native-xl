/**
 * Bars grow: a week of steps grows from the baseline with a spring or a
 * timing curve. Replay grows them again.
 *
 * Chart: bar. APIs: Bar, CartesianChart.
 *
 * - Marks do not animate on mount. The chart renders zero steps
 *   until it has its font and has rendered them (`useReplay`), then the
 *   real steps, and `Bar animate` animates between the two paths.
 * - `domain.y` is fixed, so the zero frame does not change the scale.
 */
import * as React from "react";
import { View } from "react-native";
import { DashPathEffect, useFont } from "react-native-skia";
import { Bar, CartesianChart } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryButton,
  GalleryCard,
  GalleryScreen,
  GallerySegmented,
} from "../../../components/gallery/GalleryScreen";
import { useReplay } from "../../../components/gallery/useReplay";
import { weekSteps } from "../../../data/health/steps";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";

export const meta = {
  id: "animation/bars-grow",
  title: "Bars grow",
  summary:
    "A week of steps grows from the baseline with a spring or a timing curve; replay to grow again.",
  section: "animation",
  chartType: "bar",
  apis: ["Bar", "CartesianChart"],
  features: ["animate"],
  themes: ["default", "apple", "material"],
  route: "/gallery/animation/bars-grow",
} as const satisfies GalleryMeta;

const CURVES = [
  { id: "spring", label: "Spring" },
  { id: "timing", label: "Timing" },
] as const;
type CurveId = (typeof CURVES)[number]["id"];

const ANIMATIONS = {
  spring: { type: "spring", damping: 12, stiffness: 140, mass: 0.8 },
  timing: { type: "timing", duration: 700 },
} as const;

const MAX_STEPS =
  Math.ceil(Math.max(...weekSteps.map((d) => d.steps)) / 5000) * 5000;
const ZERO = weekSteps.map((day) => ({ ...day, steps: 0 }));

export default function BarsGrow() {
  const { chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const [curve, setCurve] = React.useState<CurveId>("spring");
  const { ready, run, replay, probe } = useReplay(font !== null);

  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <View style={{ height: 260 }} testID="bars-grow-chart">
          <CartesianChart
            data={ready ? weekSteps : ZERO}
            xKey="weekday"
            yKeys={["steps"]}
            domain={{ y: [0, MAX_STEPS] }}
            domainPadding={{ left: 24, right: 24 }}
            padding={{ left: 0, right: 0, top: 12, bottom: 0 }}
            xAxis={{
              font,
              tickCount: weekSteps.length,
              labelColor: chart.axis.labelColor,
              lineWidth: 0,
            }}
            yAxis={[
              {
                font,
                axisSide: "right",
                tickCount: 4,
                formatYLabel: (value) => `${Math.round((value ?? 0) / 1000)}k`,
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
              },
            ]}
            frame={{ lineWidth: 0 }}
          >
            {({ points, chartBounds }) => (
              <>
                <Bar
                  key={run}
                  points={points.steps}
                  chartBounds={chartBounds}
                  color={chart.palette.categorical[0]}
                  innerPadding={0.35}
                  roundedCorners={{
                    topLeft: chart.mark.barRadius,
                    topRight: chart.mark.barRadius,
                  }}
                  animate={ANIMATIONS[curve]}
                />
                {probe()}
              </>
            )}
          </CartesianChart>
        </View>
        <GallerySegmented
          options={CURVES}
          selected={curve}
          onSelect={(next) => {
            setCurve(next);
            replay();
          }}
          testID="bars-grow-curve"
        />
        <GalleryButton
          label="Replay"
          onPress={replay}
          testID="bars-grow-replay"
        />
      </GalleryCard>
    </GalleryScreen>
  );
}
