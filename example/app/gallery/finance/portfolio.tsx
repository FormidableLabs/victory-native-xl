/**
 * Portfolio: the account value over a chosen range, against a benchmark
 * index scaled to the same starting value. Press and drag to read one
 * session: its value and the change since the range start.
 *
 * Chart: line + area. APIs: Area, CartesianChart, Line,
 * useChartPressState.
 *
 * - The benchmark line is the index rebased to the portfolio's value at the
 *   range start, so both lines share one dollar axis.
 * - The line takes the rising or falling colour of the whole range, like a
 *   brokerage app; the dotted line marks the range-start value.
 * - The readout updates when the pressed session changes; the indicator and
 *   point read the press state's shared values on the UI thread.
 */
import * as React from "react";
import { Text, View } from "react-native";
import {
  runOnJS,
  useAnimatedReaction,
  useDerivedValue,
} from "react-native-reanimated";
import {
  Circle,
  DashPathEffect,
  LinearGradient,
  Line as SkiaLine,
  Rect,
  useFont,
  vec,
} from "react-native-skia";
import { Area, CartesianChart, Line, useChartPressState } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
  GallerySegmented,
} from "../../../components/gallery/GalleryScreen";
import { portfolio } from "../../../data/finance/portfolio";
import {
  formatSessionDay,
  formatSessionMonth,
  monthStarts,
  sessions,
} from "../../../data/finance/sessions";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { findItem, firstItem, itemAt, lastItem } from "../../../utils/arrays";

export const meta = {
  id: "finance/portfolio",
  title: "Portfolio",
  summary:
    "Account value over a chosen range against a benchmark; press to read the change since the range start.",
  section: "finance",
  chartType: "line",
  apis: ["Area", "CartesianChart", "Line", "useChartPressState"],
  features: ["press", "reference-line"],
  themes: ["default", "apple", "material"],
  route: "/gallery/finance/portfolio",
} as const satisfies GalleryMeta;

const RANGES = [
  { id: "1m", label: "1M", sessions: 21 },
  { id: "3m", label: "3M", sessions: 63 },
  { id: "6m", label: "6M", sessions: 126 },
  { id: "1y", label: "1Y", sessions: portfolio.length },
] as const;
type RangeId = (typeof RANGES)[number]["id"];

const TICKS = 4;

/** The last `count` sessions, the benchmark rebased to the first value. */
function rangeData(count: number) {
  const slice = portfolio.slice(-count);
  const first = firstItem(slice);
  return slice.map((day) => ({
    index: day.index,
    value: day.value,
    benchmark: (day.benchmark / first.benchmark) * first.value,
  }));
}

const MAX_MONTH_TICKS = 6;

/**
 * Up to 3M: evenly spaced sessions from the first to the last. Longer:
 * month starts in the range, every second one when there are too many.
 */
function rangeTicks(first: number, last: number, count: number) {
  if (count > 63) {
    const months = monthStarts.filter(
      (index) => index >= first && index <= last,
    );
    const stride = Math.ceil(months.length / MAX_MONTH_TICKS);
    return months.filter((_, i) => i % stride === 0);
  }
  const step = (last - first) / (TICKS - 1);
  return Array.from({ length: TICKS }, (_, i) => Math.round(first + i * step));
}

const usd = (value: number) =>
  `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const signed = (value: number, text: string) =>
  `${value >= 0 ? "+" : "−"}${text}`;

/** "+$1,234.56 (+2.6%)", with a true minus sign. */
const formatChange = (from: number, to: number) => {
  const change = to - from;
  return `${signed(change, usd(Math.abs(change)))} (${signed(
    change,
    `${Math.abs((change / from) * 100).toFixed(1)}%`,
  )})`;
};

export default function Portfolio() {
  const { colors, type, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const [range, setRange] = React.useState<RangeId>("3m");
  const [pressed, setPressed] = React.useState(-1);
  const { state, isActive } = useChartPressState({
    x: 0,
    y: { value: 0, benchmark: 0 },
  });

  useAnimatedReaction(
    () => (state.isActive.value ? state.matchedIndex.value : -1),
    (index, previous) => {
      if (index !== previous) runOnJS(setPressed)(index);
    },
  );

  const count = findItem(RANGES, (option) => option.id === range).sessions;
  const data = rangeData(count);
  const first = firstItem(data);
  const last = lastItem(data);
  const shown = data[pressed] ?? last;
  const rising = last.value >= first.value;
  const trend = rising ? colors.positive : colors.negative;
  const ticks = rangeTicks(first.index, last.index, count);
  const values = data.flatMap((day) => [day.value, day.benchmark]);
  // Thousands with one decimal when the range is narrow, so labels differ.
  const kDigits = Math.max(...values) - Math.min(...values) < 6_000 ? 1 : 0;
  const formatTick = (index: number) => {
    const session = sessions[Math.round(index)];
    if (!session) return "";
    return count > 63 ? formatSessionMonth(session) : formatSessionDay(session);
  };

  const indicatorWidth = chart.selection.indicatorWidth;
  const indicatorX = useDerivedValue(
    () => state.x.position.value - indicatorWidth / 2,
  );
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {pressed >= 0
            ? formatSessionDay(itemAt(sessions, shown.index))
            : "Total value"}
        </Text>
        <Text
          testID="portfolio-value"
          style={[type.display, { color: colors.text }]}
        >
          {usd(shown.value)}
        </Text>
        <Text
          testID="portfolio-change"
          style={[
            type.body,
            {
              color:
                shown.value >= first.value ? colors.positive : colors.negative,
              fontWeight: "600",
            },
          ]}
        >
          {formatChange(first.value, shown.value)}
          <Text style={{ color: colors.textMuted, fontWeight: "400" }}>
            {`  since ${formatSessionDay(itemAt(sessions, first.index))}`}
          </Text>
        </Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {`Benchmark ${formatChange(first.value, shown.benchmark)}`}
        </Text>
        <View style={{ height: 240 }} testID="portfolio-chart">
          <CartesianChart
            data={data}
            xKey="index"
            yKeys={["value", "benchmark"]}
            domain={{ x: [first.index, last.index] }}
            domainPadding={{ top: 12, bottom: 12 }}
            padding={{ left: 0, right: 0, top: 4, bottom: 0 }}
            chartPressState={state}
            xAxis={{
              font,
              tickValues: ticks,
              tickCount: ticks.length,
              formatXLabel: formatTick,
              labelColor: chart.axis.labelColor,
              lineWidth: 0,
            }}
            yAxis={[
              {
                yKeys: ["value", "benchmark"],
                font,
                axisSide: "right",
                tickCount: 4,
                formatYLabel: (value) =>
                  `$${((value ?? 0) / 1000).toFixed(kDigits)}k`,
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
              },
            ]}
            frame={{ lineWidth: 0 }}
          >
            {({ points, chartBounds, yScale }) => (
              <>
                <Area points={points.value} y0={chartBounds.bottom}>
                  <LinearGradient
                    start={vec(0, chartBounds.top)}
                    end={vec(0, chartBounds.bottom)}
                    colors={[`${trend}40`, `${trend}00`]}
                  />
                </Area>
                <SkiaLine
                  p1={vec(chartBounds.left, yScale(first.value))}
                  p2={vec(chartBounds.right, yScale(first.value))}
                  color={colors.textMuted}
                  strokeWidth={1}
                >
                  <DashPathEffect intervals={[2, 4]} />
                </SkiaLine>
                <Line
                  points={points.benchmark}
                  color={colors.textMuted}
                  strokeWidth={1.5}
                  curveType="linear"
                >
                  <DashPathEffect intervals={[5, 4]} />
                </Line>
                <Line
                  points={points.value}
                  color={trend}
                  strokeWidth={2}
                  curveType="linear"
                />
                {isActive ? (
                  <>
                    <Rect
                      x={indicatorX}
                      y={chartBounds.top}
                      width={indicatorWidth}
                      height={chartBounds.bottom - chartBounds.top}
                      color={chart.selection.color}
                    />
                    <Circle
                      cx={state.x.position}
                      cy={state.y.benchmark.position}
                      r={chart.selection.pointRadius - 1}
                      color={colors.textMuted}
                    />
                    <Circle
                      cx={state.x.position}
                      cy={state.y.value.position}
                      r={chart.selection.pointRadius}
                      color={trend}
                    />
                  </>
                ) : null}
              </>
            )}
          </CartesianChart>
        </View>
        <GallerySegmented
          options={RANGES}
          selected={range}
          onSelect={setRange}
          testID="portfolio-range"
        />
        <Text style={[type.caption, { color: colors.textMuted }]}>
          Solid: portfolio. Dashed: benchmark index, rebased to the portfolio
          value at the range start. Dotted: the range-start value.
        </Text>
      </GalleryCard>
    </GalleryScreen>
  );
}
