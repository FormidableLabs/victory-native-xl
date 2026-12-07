/**
 * Chart styles: the last two months of one stock drawn four ways, picked
 * with a segmented control: filled candles, hollow candles, OHLC bars and
 * a close line with a gradient area.
 *
 * Chart: candlestick, OHLC, line + area. APIs: Area, CandlestickGeometry,
 * CandlestickOptionsFn, Candlestick, CartesianChart, Line,
 * getCandlestickGeometry.
 *
 * - Hollow candles use `candleOptions`: a rising candle fills with the card
 *   colour and adds a stroke paint in the rising colour.
 * - OHLC bars draw from `getCandlestickGeometry`: one Skia path per
 *   direction, with a high–low line, an open tick on the left and a close
 *   tick on the right.
 */
import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  DashPathEffect,
  LinearGradient,
  Paint,
  Path,
  Skia,
  useFont,
  vec,
} from "react-native-skia";
import {
  Area,
  Candlestick,
  type CandlestickGeometry,
  type CandlestickOptionsFn,
  CartesianChart,
  Line,
  getCandlestickGeometry,
} from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
  GallerySegmented,
} from "../../../components/gallery/GalleryScreen";
import {
  formatSessionMonth,
  monthStarts,
  sessions,
} from "../../../data/finance/sessions";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { firstItem, itemAt, lastItem } from "../../../utils/arrays";

export const meta = {
  id: "finance/chart-styles",
  title: "Chart styles",
  summary:
    "One stock as filled candles, hollow candles, OHLC bars or a close line.",
  section: "finance",
  chartType: "ohlc",
  apis: [
    "Area",
    "Candlestick",
    "CandlestickGeometry",
    "CandlestickOptionsFn",
    "CartesianChart",
    "Line",
    "getCandlestickGeometry",
  ],
  features: [],
  themes: ["default", "apple", "material"],
  route: "/gallery/finance/chart-styles",
} as const satisfies GalleryMeta;

const STYLES = [
  { id: "candles", label: "Candles" },
  { id: "hollow", label: "Hollow" },
  { id: "ohlc", label: "OHLC" },
  { id: "line", label: "Line" },
] as const;
type StyleId = (typeof STYLES)[number]["id"];

const COUNT = 40;
const data = sessions.slice(-COUNT).map((session) => ({
  index: session.index,
  open: session.open,
  high: session.high,
  low: session.low,
  close: session.close,
}));
const FIRST = firstItem(data).index;
// The change over COUNT sessions starts from the close before the first one.
const BASE_CLOSE = itemAt(sessions, sessions.length - COUNT - 1).close;
const LAST = lastItem(data).index;
/** Month starts in the range. `tickValues` alone would set the x domain to
 * their extent, so the chart also passes `domain.x`. */
const monthTicks = monthStarts.filter(
  (index) => index >= FIRST && index <= LAST,
);
const KEYS = ["open", "high", "low", "close"] as const;
const CANDLE_RATIO = 0.65;

/** One path per direction: a high–low line with open and close ticks. */
function ohlcPaths(candles: CandlestickGeometry[], tick: number) {
  const up = Skia.PathBuilder.Make();
  const down = Skia.PathBuilder.Make();
  for (const candle of candles) {
    const path = candle.status === "negative" ? down : up;
    path.moveTo(candle.x, candle.highY);
    path.lineTo(candle.x, candle.lowY);
    path.moveTo(candle.x - tick, candle.openY);
    path.lineTo(candle.x, candle.openY);
    path.moveTo(candle.x, candle.closeY);
    path.lineTo(candle.x + tick, candle.closeY);
  }
  return { up: up.build(), down: down.build() };
}

export default function ChartStyles() {
  const { colors, type, space, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const [style, setStyle] = React.useState<StyleId>("candles");

  const last = lastItem(data);
  const change = last.close - BASE_CLOSE;
  const percent = (change / BASE_CLOSE) * 100;
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;
  const hollow: CandlestickOptionsFn = ({ isPositive }) =>
    isPositive
      ? {
          body: {
            color: colors.surface,
            children: (
              <Paint
                style="stroke"
                strokeWidth={1.25}
                color={colors.positive}
              />
            ),
          },
        }
      : {};

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <View style={[styles.row, { gap: space.s }]}>
          <Text style={[type.title, { color: colors.text }]}>VNXL</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>
            Last 2 months
          </Text>
        </View>
        <Text
          style={[
            type.body,
            {
              color: change >= 0 ? colors.positive : colors.negative,
              fontWeight: "600",
            },
          ]}
        >
          {`${change >= 0 ? "+" : "−"}${Math.abs(change).toFixed(2)} (${
            change >= 0 ? "+" : "−"
          }${Math.abs(percent).toFixed(1)}%)`}
        </Text>
        <GallerySegmented
          options={STYLES}
          selected={style}
          onSelect={setStyle}
          testID="chart-styles"
        />
        <View style={{ height: 280 }} testID="chart-styles-chart">
          <CartesianChart
            data={data}
            xKey="index"
            yKeys={[...KEYS]}
            categoryLayout="band"
            domain={{ x: [FIRST - 0.5, LAST + 0.5] }}
            padding={{ left: 0, right: 0, top: 8, bottom: 0 }}
            domainPadding={{ top: 8, bottom: 8 }}
            xAxis={{
              font,
              tickValues: monthTicks,
              tickCount: monthTicks.length,
              formatXLabel: (index) => {
                const session = sessions[Math.round(index)];
                return session ? formatSessionMonth(session) : "";
              },
              labelColor: chart.axis.labelColor,
              lineColor: chart.grid.color,
              lineWidth: chart.grid.vertical ? chart.grid.width : 0,
              linePathEffect: gridDash,
            }}
            yAxis={[
              {
                yKeys: [...KEYS],
                font,
                axisSide: "right",
                tickCount: 5,
                formatYLabel: (value) => (value ?? 0).toFixed(0),
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
              },
            ]}
            frame={{ lineWidth: 0 }}
          >
            {({ points, chartBounds }) => {
              if (style === "line") {
                return (
                  <>
                    <Area
                      points={points.close}
                      y0={chartBounds.bottom}
                      animate={{ type: "timing", duration: 300 }}
                    >
                      <LinearGradient
                        start={vec(0, chartBounds.top)}
                        end={vec(0, chartBounds.bottom)}
                        colors={[`${colors.accent}55`, `${colors.accent}00`]}
                      />
                    </Area>
                    <Line
                      points={points.close}
                      color={colors.accent}
                      strokeWidth={2}
                      curveType="linear"
                      animate={{ type: "timing", duration: 300 }}
                    />
                  </>
                );
              }
              const slot = (chartBounds.right - chartBounds.left) / COUNT;
              const candleWidth = slot * CANDLE_RATIO;
              if (style === "ohlc") {
                const paths = ohlcPaths(
                  getCandlestickGeometry({
                    openPoints: points.open,
                    highPoints: points.high,
                    lowPoints: points.low,
                    closePoints: points.close,
                    candleWidth,
                  }),
                  slot * 0.42,
                );
                return (
                  <>
                    <Path
                      path={paths.up}
                      style="stroke"
                      strokeWidth={1.5}
                      color={colors.positive}
                    />
                    <Path
                      path={paths.down}
                      style="stroke"
                      strokeWidth={1.5}
                      color={colors.negative}
                    />
                  </>
                );
              }
              return (
                <Candlestick
                  openPoints={points.open}
                  highPoints={points.high}
                  lowPoints={points.low}
                  closePoints={points.close}
                  chartBounds={chartBounds}
                  candleWidth={candleWidth}
                  candleColors={{
                    positive: colors.positive,
                    negative: colors.negative,
                  }}
                  candleOptions={style === "hollow" ? hollow : undefined}
                />
              );
            }}
          </CartesianChart>
        </View>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {STYLE_NOTES[style]}
        </Text>
      </GalleryCard>
    </GalleryScreen>
  );
}

const STYLE_NOTES: Record<StyleId, string> = {
  candles:
    "Each candle spans the open and close; the wick spans the high and low.",
  hollow:
    "Rising sessions are outlined, falling sessions filled: the same data, read at a glance.",
  ohlc: "A bar per session: a tick left for the open, a tick right for the close.",
  line: "Only the close, as a line over a gradient area.",
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
});
