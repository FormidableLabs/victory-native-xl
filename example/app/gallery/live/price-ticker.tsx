/**
 * Price ticker: a price that updates twice a second, the last two minutes as
 * a line over a gradient area, a dashed last-price line with a price tag,
 * and the change since the session opened.
 *
 * Chart: streaming line and area. APIs: Area, CartesianChart,
 * CartesianChartRef, ChartBounds, Line, getTransformComponents,
 * useChartFollowState. Follow mode scrolls the chart on the UI thread, so a
 * new price slides in instead of jumping. The y range changes only when the
 * prices leave it or fill less than 60% of it, and then eases there with
 * `setViewport({ y })`. `geometry: "fixed"` keeps the line's stroke and the
 * area's gradient in screen space while y zooms. The last-price line and the
 * tag are drawn outside the plot from the matrix, so they stay put while the
 * plot scrolls under them.
 */
import * as React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { type SharedValue, useDerivedValue } from "react-native-reanimated";
import {
  DashPathEffect,
  LinearGradient,
  type Matrix4,
  RoundedRect,
  type SkFont,
  Line as SkiaLine,
  Text as SkiaText,
  useFont,
  vec,
} from "react-native-skia";
import {
  Area,
  CartesianChart,
  type CartesianChartRef,
  type ChartBounds,
  getTransformComponents,
  Line,
  useChartFollowState,
} from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { useMotionProbe } from "../../../components/MotionProbe";
import { createPriceStream } from "../../../data/live/streams";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { firstItem, lastItem } from "../../../utils/arrays";

export const meta = {
  id: "live/price-ticker",
  title: "Price ticker",
  summary:
    "A live price with a last-price line, a price tag and the change since the open.",
  section: "live",
  chartType: "area",
  apis: [
    "Area",
    "CartesianChart",
    "CartesianChartRef",
    "ChartBounds",
    "Line",
    "getTransformComponents",
    "useChartFollowState",
  ],
  features: ["streaming", "sliding-window", "reference-line", "set-viewport"],
  themes: ["default", "apple", "material"],
  route: "/gallery/live/price-ticker",
} as const satisfies GalleryMeta;

const RATE_MS = 500;
const WINDOW = 240;
// The view runs a sample or two behind the newest price, so a few more
// samples than it shows keep its left edge filled.
const KEEP = WINDOW + 4;
const Y_EASE_MS = 600;

type Tick = { tick: number; price: number };
type Range = [number, number];

/** The prices' range with headroom above and below. */
const fitY = (data: Tick[]): Range => {
  let low = Infinity;
  let high = -Infinity;
  for (const { price } of data) {
    low = Math.min(low, price);
    high = Math.max(high, price);
  }
  const pad = Math.max((high - low) * 0.2, 0.2);
  return [low - pad, high + pad];
};

/** The range to show: the current one while the prices fit it well. */
const nextY = (current: Range, data: Tick[]): Range => {
  const fit = fitY(data);
  const inside = fit[0] >= current[0] && fit[1] <= current[1];
  const loose = fit[1] - fit[0] < 0.6 * (current[1] - current[0]);
  return inside && !loose ? current : fit;
};

/** Plot y to screen y under the chart's matrix. */
const useScreenY = (matrix: SharedValue<Matrix4>, y: number) =>
  useDerivedValue(() => {
    const { scaleY, translateY } = getTransformComponents(matrix.value);
    return y * scaleY + translateY;
  });

/** The dashed last-price line and the price tag at the plot's right edge. */
function LastPrice({
  matrix,
  bounds,
  y,
  tag,
  font,
  fontSize,
  radius,
  color,
  textColor,
}: {
  matrix: SharedValue<Matrix4>;
  bounds: ChartBounds;
  y: number;
  tag: string;
  font: SkFont;
  fontSize: number;
  radius: number;
  color: string;
  textColor: string;
}) {
  const screenY = useScreenY(matrix, y);
  const tagWidth = font.measureText(tag).width + 12;
  const tagHeight = fontSize + 8;
  const p1 = useDerivedValue(() => vec(bounds.left, screenY.value));
  const p2 = useDerivedValue(() => vec(bounds.right, screenY.value));
  const tagTop = useDerivedValue(() => screenY.value - tagHeight / 2);
  const textY = useDerivedValue(() => screenY.value + fontSize / 2 - 1);
  return (
    <>
      <SkiaLine p1={p1} p2={p2} color={color} strokeWidth={1}>
        <DashPathEffect intervals={[4, 4]} />
      </SkiaLine>
      <RoundedRect
        x={bounds.right - tagWidth}
        y={tagTop}
        width={tagWidth}
        height={tagHeight}
        r={Math.min(radius, tagHeight / 2)}
        color={color}
      />
      <SkiaText
        x={bounds.right - tagWidth + 6}
        y={textY}
        text={tag}
        font={font}
        color={textColor}
      />
    </>
  );
}

export default function PriceTicker() {
  const { colors, type, space, radii, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const chartRef = React.useRef<CartesianChartRef>(null);
  const [stream] = React.useState(() => createPriceStream(3201));
  const [data, setData] = React.useState<Tick[]>(() =>
    Array.from({ length: KEEP }, () => stream.next()),
  );
  const [open] = React.useState(() => firstItem(data).price);
  const [running, setRunning] = React.useState(true);
  // Two minutes of x; the chart cannot be panned.
  const { state: transform } = useChartFollowState({ span: WINDOW });
  // The chart's base y range, set once; later ranges are eased to.
  const [baseY] = React.useState(() => fitY(data));
  const shownY = React.useRef(baseY);

  React.useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const sample = stream.next();
      setData((previous) => [...previous.slice(1 - KEEP), sample]);
    }, RATE_MS);
    return () => clearInterval(id);
  }, [running, stream]);

  React.useEffect(() => {
    const next = nextY(shownY.current, data);
    if (next === shownY.current) return;
    shownY.current = next;
    chartRef.current?.actions.setViewport(
      { y: next },
      { animate: { duration: Y_EASE_MS } },
    );
  }, [data]);

  const last = lastItem(data).price;
  // The perf lab samples the view's right edge on the UI thread.
  const edge = useDerivedValue(() => transform.window.value.x[1]);
  useMotionProbe(edge);
  const change = last - open;
  const trend = change >= 0 ? colors.positive : colors.negative;
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;
  const tag = last.toFixed(2);

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          Synthetic price, USD
        </Text>
        <Text
          testID="price-ticker-callout"
          style={[type.display, { color: colors.text }]}
        >
          {tag}
        </Text>
        <Text style={[type.body, { color: trend, fontWeight: "600" }]}>
          {`${change >= 0 ? "+" : "−"}${Math.abs(change).toFixed(2)} (${(
            (Math.abs(change) / open) *
            100
          ).toFixed(2)}%) since open`}
        </Text>
        <View style={{ height: 240 }}>
          <CartesianChart
            ref={chartRef}
            data={data}
            xKey="tick"
            yKeys={["price"]}
            viewport={{ y: baseY }}
            transformState={transform}
            transformConfig={{
              geometry: "fixed",
              pan: { enabled: false },
              pinch: { enabled: false },
            }}
            yAxis={[
              {
                yKeys: ["price"],
                font,
                tickCount: 4,
                axisSide: "right",
                enableRescaling: true,
                formatYLabel: (value) => value.toFixed(1),
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
              },
            ]}
            frame={{ lineWidth: 0 }}
            renderOutside={({ points, chartBounds }) =>
              font ? (
                <LastPrice
                  matrix={transform.matrix}
                  bounds={chartBounds}
                  y={points.price[points.price.length - 1]?.y ?? 0}
                  tag={tag}
                  font={font}
                  fontSize={chart.axis.fontSize}
                  radius={radii.control}
                  color={trend}
                  textColor={colors.background}
                />
              ) : null
            }
          >
            {({ points, chartBounds }) => (
              <>
                <Area
                  points={points.price}
                  // Far below the plot, so the fill reaches its bottom at
                  // any y range.
                  y0={
                    chartBounds.bottom +
                    4 * (chartBounds.bottom - chartBounds.top)
                  }
                  curveType="linear"
                >
                  <LinearGradient
                    start={vec(0, chartBounds.top)}
                    end={vec(0, chartBounds.bottom)}
                    colors={[`${trend}55`, `${trend}00`]}
                  />
                </Area>
                <Line
                  points={points.price}
                  color={trend}
                  strokeWidth={chart.mark.strokeWidth}
                />
              </>
            )}
          </CartesianChart>
        </View>
        <Pressable
          testID="price-ticker-pause"
          accessibilityRole="button"
          onPress={() => setRunning((value) => !value)}
          style={[
            styles.button,
            {
              borderRadius: radii.control,
              borderColor: colors.accent,
              paddingHorizontal: space.m,
              paddingVertical: space.s,
            },
          ]}
        >
          <Text style={[type.caption, { color: colors.accent }]}>
            {running ? "Pause" : "Resume"}
          </Text>
        </Pressable>
      </GalleryCard>
    </GalleryScreen>
  );
}

const styles = StyleSheet.create({
  button: { borderWidth: 1, alignSelf: "flex-start" },
});
