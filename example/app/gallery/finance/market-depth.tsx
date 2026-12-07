/**
 * Market depth: an order book as two cumulative step areas. Bids rise to
 * the left of the mid price, asks to the right. Press a price level to read
 * the size that would fill there.
 *
 * Chart: step area. APIs: Area, CartesianChart, Line, useChartPressState.
 *
 * - Each side is one y key; the other side's levels are `null`, so each
 *   area stops at the mid price instead of joining the other side.
 * - Each level holds its size until the next level away from the mid:
 *   `stepBefore` for bids, `stepAfter` for asks.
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
} from "../../../components/gallery/GalleryScreen";
import {
  BEST_ASK,
  BEST_BID,
  MID_PRICE,
  book,
} from "../../../data/finance/depth";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";

export const meta = {
  id: "finance/market-depth",
  title: "Market depth",
  summary:
    "An order book as cumulative bid and ask step areas; press a price to read the depth.",
  section: "finance",
  chartType: "step-line",
  apis: ["Area", "CartesianChart", "Line", "useChartPressState"],
  features: ["press", "reference-line"],
  themes: ["default", "apple", "material"],
  route: "/gallery/finance/market-depth",
} as const satisfies GalleryMeta;

const IS_BID = book.map((level) => level.bid !== null);

const shares = (value: number) =>
  value >= 10_000
    ? `${(value / 1000).toFixed(1)}k`
    : value.toLocaleString("en-US");

export default function MarketDepth() {
  const { colors, type, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const [pressed, setPressed] = React.useState(-1);
  const { state, isActive } = useChartPressState({
    x: 0,
    y: { bid: 0, ask: 0 },
  });

  useAnimatedReaction(
    () => (state.isActive.value ? state.matchedIndex.value : -1),
    (index, previous) => {
      if (index !== previous) runOnJS(setPressed)(index);
    },
  );

  const indicatorWidth = chart.selection.indicatorWidth;
  const indicatorX = useDerivedValue(
    () => state.x.position.value - indicatorWidth / 2,
  );
  const pointY = useDerivedValue(() =>
    IS_BID[state.matchedIndex.value]
      ? state.y.bid.position.value
      : state.y.ask.position.value,
  );
  const pointColor = useDerivedValue(() =>
    IS_BID[state.matchedIndex.value] ? colors.positive : colors.negative,
  );

  const level = book[pressed];
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {level
            ? level.bid !== null
              ? `Bids at $${level.price.toFixed(2)} or higher`
              : `Asks at $${level.price.toFixed(2)} or lower`
            : "VNXL mid price"}
        </Text>
        <Text
          testID="market-depth-readout"
          style={[type.display, { color: colors.text }]}
        >
          {level
            ? `${shares(level.bid ?? level.ask ?? 0)} shares`
            : `$${MID_PRICE.toFixed(3)}`}
        </Text>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {`Best bid $${BEST_BID.toFixed(2)} · best ask $${BEST_ASK.toFixed(
            2,
          )} · spread $${(BEST_ASK - BEST_BID).toFixed(2)}`}
        </Text>
        <View style={{ height: 260 }} testID="market-depth-chart">
          <CartesianChart
            data={book}
            xKey="price"
            yKeys={["bid", "ask"]}
            domain={{ y: [0] }}
            domainPadding={{ top: 12 }}
            padding={{ left: 0, right: 0, top: 4, bottom: 0 }}
            chartPressState={state}
            xAxis={{
              font,
              tickCount: 5,
              formatXLabel: (value) => `$${value.toFixed(2)}`,
              labelColor: chart.axis.labelColor,
              lineWidth: 0,
            }}
            yAxis={[
              {
                yKeys: ["bid", "ask"],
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
            {({ points, chartBounds, xScale }) => (
              <>
                <Area
                  points={points.bid}
                  y0={chartBounds.bottom}
                  curveType="stepBefore"
                  color={colors.positive}
                  opacity={0.22}
                />
                <Area
                  points={points.ask}
                  y0={chartBounds.bottom}
                  curveType="stepAfter"
                  color={colors.negative}
                  opacity={0.22}
                />
                <Line
                  points={points.bid}
                  curveType="stepBefore"
                  color={colors.positive}
                  strokeWidth={2}
                />
                <Line
                  points={points.ask}
                  curveType="stepAfter"
                  color={colors.negative}
                  strokeWidth={2}
                />
                <SkiaLine
                  p1={vec(xScale(MID_PRICE), chartBounds.top)}
                  p2={vec(xScale(MID_PRICE), chartBounds.bottom)}
                  color={colors.textMuted}
                  strokeWidth={1}
                >
                  <DashPathEffect intervals={[3, 4]} />
                </SkiaLine>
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
                      cy={pointY}
                      r={chart.selection.pointRadius}
                      color={pointColor}
                    />
                  </>
                ) : null}
              </>
            )}
          </CartesianChart>
        </View>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          Green: bids, the shares buyers want at each price or higher. Red:
          asks, the shares sellers offer at each price or lower. Dashed: the mid
          price.
        </Text>
      </GalleryCard>
    </GalleryScreen>
  );
}
