/**
 * Daily returns: a year of day-on-day changes as a histogram, with the
 * normal curve of the same mean and spread over it. Fat tails show where
 * bars stand above the curve. Press a bar to read its range and count.
 *
 * Chart: histogram + curve. APIs: Bar, CartesianChart, binData,
 * useChartPressState.
 *
 * - `binData` makes even 0.5% bins; the chart uses `categoryLayout="band"`
 *   and `domain.x` from the outer bin edges, so the bars touch.
 * - Losses and gains are two y keys (the other is 0), so they take two
 *   colours.
 * - The normal curve is a Skia path from `xScale` and `yScale`: the
 *   expected count per bin at each x.
 */
import * as React from "react";
import { Text, View } from "react-native";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import {
  DashPathEffect,
  Line as SkiaLine,
  Path,
  Skia,
  useFont,
  vec,
} from "react-native-skia";
import {
  Bar,
  CartesianChart,
  binData,
  useChartPressState,
} from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { dailyReturns } from "../../../data/finance/indicators";
import { sessions } from "../../../data/finance/sessions";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";

export const meta = {
  id: "finance/returns-histogram",
  title: "Daily returns",
  summary:
    "A year of daily returns as a histogram with a normal curve; press a bar to read it.",
  section: "finance",
  chartType: "histogram",
  apis: ["Bar", "CartesianChart", "binData", "useChartPressState"],
  features: ["press"],
  themes: ["default", "apple", "material"],
  route: "/gallery/finance/returns-histogram",
} as const satisfies GalleryMeta;

const returns = dailyReturns(sessions.map((session) => session.close));
const BIN_WIDTH = 0.5;
const low = Math.floor(Math.min(...returns) / BIN_WIDTH) * BIN_WIDTH;
const high = Math.ceil(Math.max(...returns) / BIN_WIDTH) * BIN_WIDTH;
const thresholds = Array.from(
  { length: Math.round((high - low) / BIN_WIDTH) - 1 },
  (_, i) => low + (i + 1) * BIN_WIDTH,
);
const bins = binData(returns, { thresholds, domain: [low, high] });
const data = bins.map((bin) => ({
  x: bin.x,
  loss: bin.x < 0 ? bin.count : 0,
  gain: bin.x < 0 ? 0 : bin.count,
}));

const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length;
const sd = Math.sqrt(
  returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
    (returns.length - 1),
);
const withinOne =
  returns.filter((value) => Math.abs(value - mean) <= sd).length /
  returns.length;
/** Expected days per bin at `x` if returns were normal. */
const expected = (x: number) =>
  (returns.length * BIN_WIDTH * Math.exp(-(((x - mean) / sd) ** 2) / 2)) /
  (sd * Math.sqrt(2 * Math.PI));
const CURVE_STEPS = 120;

/** "−1.5%", with a true minus sign. */
const percent = (value: number, digits = 1) =>
  `${value < 0 ? "−" : value > 0 ? "+" : ""}${Math.abs(value).toFixed(digits)}%`;

export default function ReturnsHistogram() {
  const { colors, type, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const [pressed, setPressed] = React.useState(-1);
  const { state } = useChartPressState({ x: 0, y: { loss: 0, gain: 0 } });

  useAnimatedReaction(
    () => (state.isActive.value ? state.matchedIndex.value : -1),
    (index, previous) => {
      if (index !== previous) runOnJS(setPressed)(index);
    },
  );

  const bin = bins[pressed];
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {bin
            ? `${percent(bin.x0)} to ${percent(bin.x1)}`
            : `VNXL, ${returns.length} sessions`}
        </Text>
        <Text
          testID="returns-histogram-readout"
          style={[type.display, { color: colors.text }]}
        >
          {bin
            ? `${bin.count} ${bin.count === 1 ? "day" : "days"}`
            : `σ ${sd.toFixed(2)}%`}
        </Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {bin
            ? `Normal curve expects ${expected(bin.x).toFixed(1)}`
            : `Mean ${percent(mean, 2)} · worst ${percent(
                Math.min(...returns),
              )} · best ${percent(Math.max(...returns))} · ${Math.round(
                withinOne * 100,
              )}% within 1σ`}
        </Text>
        <View style={{ height: 240 }} testID="returns-histogram-chart">
          <CartesianChart
            data={data}
            xKey="x"
            yKeys={["loss", "gain"]}
            categoryLayout="band"
            domain={{ x: [low, high], y: [0] }}
            domainPadding={{ top: 12 }}
            padding={{ left: 0, right: 0, top: 4, bottom: 0 }}
            chartPressState={state}
            xAxis={{
              font,
              tickValues: [-4, -2, 0, 2, 4].filter(
                (tick) => tick > low && tick < high,
              ),
              formatXLabel: (value) => percent(value, 0),
              labelColor: chart.axis.labelColor,
              lineWidth: 0,
            }}
            yAxis={[
              {
                yKeys: ["loss", "gain"],
                font,
                axisSide: "right",
                tickCount: 4,
                formatYLabel: (value) => (value ?? 0).toFixed(0),
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
              },
            ]}
            frame={{ lineWidth: 0 }}
          >
            {({ points, chartBounds, xScale, yScale }) => {
              return (
                <>
                  <Bar
                    points={points.loss}
                    chartBounds={chartBounds}
                    innerPadding={0.12}
                    color={colors.negative}
                    opacity={pressed >= 0 ? 0.55 : 0.85}
                  />
                  <Bar
                    points={points.gain}
                    chartBounds={chartBounds}
                    innerPadding={0.12}
                    color={colors.positive}
                    opacity={pressed >= 0 ? 0.55 : 0.85}
                  />
                  {bin ? (
                    <Bar
                      points={[points.loss[pressed], points.gain[pressed]]
                        .filter((point) => point !== undefined)
                        .filter((point) => (point.yValue ?? 0) > 0)
                        .slice(0, 1)}
                      chartBounds={chartBounds}
                      innerPadding={0.12}
                      color={bin.x < 0 ? colors.negative : colors.positive}
                    />
                  ) : null}
                  <NormalCurve
                    xScale={xScale}
                    yScale={yScale}
                    color={colors.text}
                  />
                  <SkiaLine
                    p1={vec(xScale(mean), chartBounds.top)}
                    p2={vec(xScale(mean), chartBounds.bottom)}
                    color={colors.textMuted}
                    strokeWidth={1}
                  >
                    <DashPathEffect intervals={[3, 4]} />
                  </SkiaLine>
                </>
              );
            }}
          </CartesianChart>
        </View>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          Bars: days in each 0.5% bin. Line: a normal distribution with the same
          mean and spread. Dashed: the mean.
        </Text>
      </GalleryCard>
    </GalleryScreen>
  );
}

/**
 * Its own component, so the compiler keeps the built path while the scales
 * stay the same: a press re-renders the chart, not the curve.
 */
function NormalCurve({
  xScale,
  yScale,
  color,
}: {
  xScale: (value: number) => number;
  yScale: (value: number) => number;
  color: string;
}) {
  const curve = Skia.PathBuilder.Make();
  for (let step = 0; step <= CURVE_STEPS; step += 1) {
    const x = low + ((high - low) * step) / CURVE_STEPS;
    if (step === 0) curve.moveTo(xScale(x), yScale(expected(x)));
    else curve.lineTo(xScale(x), yScale(expected(x)));
  }
  return (
    <Path path={curve.build()} style="stroke" strokeWidth={2} color={color} />
  );
}
