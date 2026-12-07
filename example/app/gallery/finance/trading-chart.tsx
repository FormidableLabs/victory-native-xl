/**
 * Trading chart: a year of daily candles with a 20- and 50-session moving
 * average and Bollinger bands, over a volume pane. Both panes share one
 * transform state, so a pan or pinch on either moves both. Pan with
 * momentum; pinch to zoom; hold, then drag, for a crosshair with the
 * session's values. Range buttons move the view with `setViewport`.
 *
 * Chart: candlestick + line + area range, bars. APIs: AreaRange, Bar,
 * Candlestick, CartesianChart, CartesianChartRef, ChartPressState,
 * ChartTransformState, Line, getTransformComponents, useChartPressState,
 * useChartTransformState.
 *
 * - The x axis is the session number, so weekends and holidays leave no
 *   gaps; labels map a session number to its date.
 * - Indicators are computed in example code (`data/finance/indicators.ts`).
 * - Both panes fit their y range to the visible sessions
 *   (`transformState.window`) when the view comes to rest
 *   (`transformState.phase` is "idle"). While it moves, they refit when a
 *   session within a quarter view of the visible ones leaves the y range,
 *   and then fit half a view beyond each side, so a pan refits seldom and
 *   before candles leave the plot. A range button fits both the current
 *   and the target window, and moves the view once that fit has rendered.
 *   The marks do not animate, so they move with the y axis labels.
 * - Both charts pass `domain.x` from half a session before the first to
 *   half a session after the last, so the first and last candles get whole
 *   bands. Month `tickValues` alone would set the x domain to the first and
 *   last month start, and the y grid lines span the x domain.
 * - The crosshair, legend and tags run on the UI thread: shared values and
 *   Skia text, no React state per frame. They draw in `renderOutside`, so
 *   they map the press position through the transform matrix themselves.
 */
import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  runOnJS,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
} from "react-native-reanimated";
import {
  DashPathEffect,
  Group,
  RoundedRect,
  Line as SkiaLine,
  Text as SkiaText,
  type SkFont,
  useFont,
  vec,
} from "react-native-skia";
import {
  AreaRange,
  Bar,
  Candlestick,
  CartesianChart,
  type CartesianChartRef,
  type ChartPressState,
  type ChartTransformState,
  Line,
  getTransformComponents,
  useChartPressState,
  useChartTransformState,
  type ChartTransformConfig,
} from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
  GallerySegmented,
} from "../../../components/gallery/GalleryScreen";
import {
  bollingerBands,
  movingAverage,
} from "../../../data/finance/indicators";
import {
  formatSessionDay,
  formatSessionMonth,
  monthStarts,
  sessions,
} from "../../../data/finance/sessions";
import { type ChartTheme, useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { findItem, itemAt, lastItem } from "../../../utils/arrays";

export const meta = {
  id: "finance/trading-chart",
  title: "Trading chart",
  summary:
    "Candles with moving averages and Bollinger bands over volume; pan, pinch and hold for a crosshair.",
  section: "finance",
  chartType: "candlestick",
  apis: [
    "AreaRange",
    "Bar",
    "Candlestick",
    "CartesianChart",
    "CartesianChartRef",
    "ChartPressState",
    "ChartTransformConfig",
    "ChartTransformState",
    "Line",
    "getTransformComponents",
    "useChartPressState",
    "useChartTransformState",
  ],
  features: [
    "pan-zoom",
    "momentum",
    "fixed-geometry",
    "synced-charts",
    "crosshair",
    "set-viewport",
    "indicators",
    "hover",
  ],
  themes: ["default", "apple", "material"],
  route: "/gallery/finance/trading-chart",
} as const satisfies GalleryMeta;

const COUNT = sessions.length;
const closes = sessions.map((session) => session.close);
const sma20 = movingAverage(closes, 20);
const sma50 = movingAverage(closes, 50);
const bands = bollingerBands(closes, 20, 2);

const priceData = sessions.map((session, index) => ({
  index: session.index,
  open: session.open,
  high: session.high,
  low: session.low,
  close: session.close,
  sma20: sma20[index] ?? null,
  sma50: sma50[index] ?? null,
  upper: bands.upper[index] ?? null,
  lower: bands.lower[index] ?? null,
}));
const volumeData = sessions.map((session) => ({
  index: session.index,
  up: session.close >= session.open ? session.volume : null,
  down: session.close < session.open ? session.volume : null,
}));

// Plain arrays for the UI-thread legend.
const opens = sessions.map((session) => session.open);
const highs = sessions.map((session) => session.high);
const lows = sessions.map((session) => session.low);
// Each session's price extent with its Bollinger band, for the y fit.
const floors = sessions.map((session, index) =>
  Math.min(session.low, bands.lower[index] ?? Infinity),
);
const ceilings = sessions.map((session, index) =>
  Math.max(session.high, bands.upper[index] ?? -Infinity),
);
const volumes = sessions.map((session) => session.volume);
const dayLabels = sessions.map((session) => formatSessionDay(session));
const sma20Values = sma20.map((value) => value ?? -1);
const sma50Values = sma50.map((value) => value ?? -1);

const RANGES = [
  { id: "1m", label: "1M", sessions: 21 },
  { id: "3m", label: "3M", sessions: 63 },
  { id: "6m", label: "6M", sessions: 126 },
  { id: "1y", label: "1Y", sessions: COUNT },
] as const;
type RangeId = (typeof RANGES)[number]["id"];

const windowFor = (count: number): [number, number] => [
  COUNT - count - 0.5,
  COUNT - 0.5,
];
const INITIAL_WINDOW = windowFor(63);
const PRICE_KEYS = [
  "open",
  "high",
  "low",
  "close",
  "sma20",
  "sma50",
  "upper",
  "lower",
] as const;
const LABEL_WIDTH = 52;
const PADDING = { left: 0, right: 0, top: 8, bottom: 0 };
/** The legend's three lines sit above the price plot. */
const LEGEND_HEIGHT = 58;
const PRICE_PADDING = { ...PADDING, top: LEGEND_HEIGHT };
const PRICE_HEIGHT = 330;
/** The price plot's height: the x axis has no labels, so it takes no room. */
const PRICE_PLOT_HEIGHT =
  PRICE_HEIGHT - PRICE_PADDING.top - PRICE_PADDING.bottom;
/** Room under the month labels for the crosshair's date tag. */
const VOLUME_PADDING = { ...PADDING, bottom: 4 };

type Fit = {
  price: [number, number];
  volume: [number, number];
  monthStep: number;
};

/** The lowest and highest price of the sessions in [from, to]. */
function priceExtent(from: number, to: number): [number, number] {
  "worklet";
  const first = Math.max(0, Math.ceil(from));
  const last = Math.min(COUNT - 1, Math.floor(to));
  let low = Infinity;
  let high = -Infinity;
  for (let index = first; index <= last; index += 1) {
    low = Math.min(low, floors[index] ?? Infinity);
    high = Math.max(high, ceilings[index] ?? -Infinity);
  }
  return [low, high];
}

/**
 * The price and volume range of the sessions in [from, to], widened by
 * `ahead` sessions on each side, and the month label step for [from, to].
 */
function fitRanges(from: number, to: number, ahead = 0): Fit {
  "worklet";
  const [low, high] = priceExtent(from - ahead, to + ahead);
  const first = Math.max(0, Math.ceil(from - ahead));
  const last = Math.min(COUNT - 1, Math.floor(to + ahead));
  let volume = 0;
  for (let index = first; index <= last; index += 1) {
    volume = Math.max(volume, volumes[index] ?? 0);
  }
  const span = high - low;
  return {
    price: [low - span * 0.04, high + span * 0.04],
    volume: [0, volume * 1.08],
    // Months between labels, so they do not crowd when zoomed out.
    monthStep: to - from > 160 ? 3 : to - from > 90 ? 2 : 1,
  };
}

/** Sessions in view, from `window.x` (fractions of the initial window). */
function visibleSessions(visible: [number, number]): [number, number] {
  "worklet";
  const [start, end] = INITIAL_WINDOW;
  return [
    start + visible[0] * (end - start),
    start + visible[1] * (end - start),
  ];
}

const formatPrice = (value: number) => {
  "worklet";
  return value.toFixed(2);
};
const formatVolume = (value: number) => {
  "worklet";
  return value >= 1e6
    ? `${(value / 1e6).toFixed(1)}M`
    : `${Math.round(value / 1e3)}K`;
};

export default function TradingChart() {
  const theme = useChartTheme();
  const { colors, type, space, radii, chart } = theme;
  const font = useFont(inter, chart.axis.fontSize);
  const legendFont = useFont(inter, chart.axis.fontSize + 1);
  const priceRef = React.useRef<CartesianChartRef>(null);
  const { state: transform } = useChartTransformState();
  const { state: press } = useChartPressState({
    x: 0,
    y: {
      open: 0,
      high: 0,
      low: 0,
      close: 0,
      sma20: 0,
      sma50: 0,
      upper: 0,
      lower: 0,
    },
  });
  const [range, setRange] = React.useState<RangeId | null>("3m");
  const [fit, setFit] = React.useState(() =>
    fitRanges(INITIAL_WINDOW[0], INITIAL_WINDOW[1]),
  );
  // The price range last asked for, read on the UI thread while the view
  // moves. It changes before React renders the new range, so a moving view
  // asks once per refit, not once per frame until the render.
  const askedPrice = useSharedValue(fit.price);

  const last = lastItem(sessions);
  const previous = itemAt(sessions, COUNT - 2);
  const change = last.close - previous.close;
  const trend = change >= 0 ? colors.positive : colors.negative;
  const pricePixels = PRICE_PLOT_HEIGHT / (fit.price[1] - fit.price[0]);
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  const applyFit = (next: Fit) => {
    setFit((current) =>
      Math.abs(current.price[0] - next.price[0]) < 0.01 &&
      Math.abs(current.price[1] - next.price[1]) < 0.01 &&
      current.volume[1] === next.volume[1] &&
      current.monthStep === next.monthStep
        ? current
        : next,
    );
  };

  // Fit both panes' y range to the sessions in view: exactly when the view
  // comes to rest; while it moves, only when a session near the view leaves
  // the range. The range renders a few frames after it is asked for, so the
  // check looks a quarter view ahead. `window.x` is the visible part of the
  // untransformed plot, as fractions; with a `viewport` prop that plot is the
  // viewport window.
  useAnimatedReaction(
    () => ({
      idle: transform.phase.value === "idle",
      visible: transform.window.value.x,
    }),
    ({ idle, visible }, previous) => {
      if (
        previous &&
        idle === previous.idle &&
        visible[0] === previous.visible[0] &&
        visible[1] === previous.visible[1]
      )
        return;
      const [from, to] = visibleSessions(visible);
      const span = to - from;
      if (!idle) {
        const [low, high] = priceExtent(from - span / 4, to + span / 4);
        const [askedLow, askedHigh] = askedPrice.value;
        if (low >= askedLow && high <= askedHigh) return;
      }
      const next = fitRanges(from, to, idle ? 0 : span / 2);
      askedPrice.value = next.price;
      runOnJS(applyFit)(next);
    },
  );

  // A pan or pinch leaves the preset ranges.
  useAnimatedReaction(
    () => transform.phase.value === "gesturing",
    (gesturing, previous) => {
      if (gesturing && !previous) runOnJS(setRange)(null);
    },
  );

  // The window a range button moves the view to. A new object per tap, so
  // the same button tapped again moves the view again.
  const [viewportTarget, setViewportTarget] = React.useState<{
    x: [number, number];
  } | null>(null);

  const showRange = (id: RangeId, count: number) => {
    setRange(id);
    // Fit the current and the target window together, so no session in
    // view leaves the y range while the view moves.
    const [from, to] = visibleSessions(transform.window.get().x);
    const target = windowFor(count);
    const next = fitRanges(Math.min(from, target[0]), Math.max(to, target[1]));
    askedPrice.set(next.price);
    applyFit(next);
    setViewportTarget({ x: target });
  };

  // The view moves on the UI thread at once, but the new y range draws only
  // after React renders it: start the move after that render.
  React.useEffect(() => {
    if (!viewportTarget) return;
    priceRef.current?.actions.setViewport(viewportTarget, {
      animate: { duration: 450 },
    });
  }, [viewportTarget]);

  const monthTicks = monthStarts.filter(
    (_, index) => index % fit.monthStep === 0,
  );
  const xGrid = {
    lineColor: chart.grid.color,
    lineWidth: chart.grid.vertical ? chart.grid.width : 0,
    linePathEffect: gridDash,
    tickValues: monthTicks,
    tickCount: monthTicks.length,
  };
  const transformConfig: ChartTransformConfig = {
    pan: { dimensions: "x" },
    pinch: { dimensions: "x" },
    panBounds: { x: [-0.5, COUNT - 0.5] },
    zoomLimits: { x: { min: 63 / COUNT, max: 63 / 12 } },
    momentum: true,
    geometry: "fixed",
  };

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <View style={[styles.row, { gap: space.s }]}>
          <Text style={[type.title, { color: colors.text }]}>VNXL</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>
            Synthetic stock · USD · daily
          </Text>
        </View>
        <View style={[styles.row, { gap: space.m }]}>
          <Text
            testID="trading-chart-last"
            style={[type.display, { color: colors.text }]}
          >
            {last.close.toFixed(2)}
          </Text>
          <Text style={[type.body, { color: trend, fontWeight: "600" }]}>
            {`${change >= 0 ? "+" : "−"}${Math.abs(change).toFixed(2)} (${
              change >= 0 ? "+" : "−"
            }${((Math.abs(change) / previous.close) * 100).toFixed(2)}%)`}
          </Text>
        </View>

        <View style={{ height: PRICE_HEIGHT }} testID="trading-chart-price">
          <CartesianChart
            ref={priceRef}
            data={priceData}
            xKey="index"
            yKeys={[...PRICE_KEYS]}
            categoryLayout="band"
            padding={PRICE_PADDING}
            domain={{ x: [-0.5, COUNT - 0.5], y: fit.price }}
            viewport={{ x: INITIAL_WINDOW }}
            transformState={transform}
            transformConfig={transformConfig}
            chartPressState={press}
            chartPressConfig={{
              pan: { activateAfterLongPress: 180 },
              hover: true,
            }}
            xAxis={{ ...xGrid, font: null }}
            yAxis={[
              {
                yKeys: [...PRICE_KEYS],
                font,
                axisSide: "right",
                labelWidth: LABEL_WIDTH,
                tickCount: 5,
                // The last-price tag sits in this gutter; a label it
                // would half cover is hidden, as trading apps do.
                formatYLabel: (value) =>
                  Math.abs((value ?? 0) - last.close) * pricePixels <
                  chart.axis.fontSize + 4
                    ? ""
                    : (value ?? 0).toFixed(0),
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
              },
            ]}
            frame={{ lineWidth: 0 }}
            renderOutside={({ chartBounds, yScale }) => (
              <>
                <LastPriceLine
                  y={yScale(last.close)}
                  left={chartBounds.left}
                  right={chartBounds.right}
                  top={chartBounds.top}
                  bottom={chartBounds.bottom}
                  label={last.close.toFixed(2)}
                  color={trend}
                  textColor={colors.background}
                  font={font}
                  radius={radii.control}
                />
                <Crosshair
                  press={press}
                  transform={transform}
                  top={chartBounds.top}
                  bottom={chartBounds.bottom}
                  left={chartBounds.left}
                  right={chartBounds.right}
                  font={font}
                  theme={theme}
                  priceTag
                />
                <Legend
                  press={press}
                  x={chartBounds.left + 4}
                  y={chartBounds.top - LEGEND_HEIGHT + 14}
                  font={legendFont}
                  theme={theme}
                />
              </>
            )}
          >
            {({ points, chartBounds }) => (
              <>
                <AreaRange
                  upperPoints={points.upper}
                  lowerPoints={points.lower}
                  color={chart.palette.categorical[0]}
                  opacity={0.1}
                />
                <Line
                  points={points.upper}
                  color={chart.palette.categorical[0]}
                  opacity={0.35}
                  strokeWidth={1}
                />
                <Line
                  points={points.lower}
                  color={chart.palette.categorical[0]}
                  opacity={0.35}
                  strokeWidth={1}
                />
                <Candlestick
                  openPoints={points.open}
                  highPoints={points.high}
                  lowPoints={points.low}
                  closePoints={points.close}
                  chartBounds={chartBounds}
                  candleRatio={0.7}
                  wickStrokeWidth={1}
                  candleColors={{
                    positive: colors.positive,
                    negative: colors.negative,
                    neutral: colors.textMuted,
                  }}
                />
                <Line
                  points={points.sma20}
                  color={chart.palette.categorical[1]}
                  strokeWidth={1.5}
                />
                <Line
                  points={points.sma50}
                  color={chart.palette.categorical[2]}
                  strokeWidth={1.5}
                />
              </>
            )}
          </CartesianChart>
        </View>

        <View style={{ height: 110 }} testID="trading-chart-volume">
          <CartesianChart
            data={volumeData}
            xKey="index"
            yKeys={["up", "down"]}
            categoryLayout="band"
            padding={VOLUME_PADDING}
            domain={{ x: [-0.5, COUNT - 0.5], y: fit.volume }}
            viewport={{ x: INITIAL_WINDOW }}
            transformState={transform}
            transformConfig={transformConfig}
            xAxis={{
              ...xGrid,
              font,
              labelColor: chart.axis.labelColor,
              formatXLabel: (index) => {
                const session = sessions[Math.round(index)];
                return session ? formatSessionMonth(session) : "";
              },
            }}
            yAxis={[
              {
                yKeys: ["up", "down"],
                font,
                axisSide: "right",
                labelWidth: LABEL_WIDTH,
                tickCount: 2,
                formatYLabel: (value) =>
                  value != null && value > 0 ? formatVolume(value) : "",
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: 0,
              },
            ]}
            frame={{ lineWidth: 0 }}
            renderOutside={({ chartBounds }) => (
              <Crosshair
                press={press}
                transform={transform}
                top={chartBounds.top}
                bottom={chartBounds.bottom}
                left={chartBounds.left}
                right={chartBounds.right}
                font={font}
                theme={theme}
                dateTag
              />
            )}
          >
            {({ points, chartBounds }) => (
              <>
                <Bar
                  points={points.up}
                  chartBounds={chartBounds}
                  color={colors.positive}
                  opacity={0.55}
                  innerPadding={0.3}
                />
                <Bar
                  points={points.down}
                  chartBounds={chartBounds}
                  color={colors.negative}
                  opacity={0.55}
                  innerPadding={0.3}
                />
              </>
            )}
          </CartesianChart>
        </View>

        <GallerySegmented
          options={RANGES}
          selected={range}
          onSelect={(id) => {
            const option = findItem(RANGES, (item) => item.id === id);
            showRange(option.id, option.sessions);
          }}
          testID="trading-chart-range"
        />
        <View style={[styles.row, styles.wrap, { gap: space.m }]}>
          <Key color={chart.palette.categorical[1]} label="SMA 20" />
          <Key color={chart.palette.categorical[2]} label="SMA 50" />
          <Key color={chart.palette.categorical[0]} label="Bollinger 20, 2σ" />
        </View>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          Drag to pan, pinch to zoom, hold then drag for the crosshair.
        </Text>
      </GalleryCard>
    </GalleryScreen>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  const { colors, type, space } = useChartTheme();
  return (
    <View style={[styles.row, { gap: space.xs }]}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <Text style={[type.caption, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

/** A dashed line at the last close, with a price tag in the axis gutter. */
function LastPriceLine({
  y,
  left,
  right,
  top,
  bottom,
  label,
  color,
  textColor,
  font,
  radius,
}: {
  y: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  label: string;
  color: string;
  textColor: string;
  font: SkFont | null;
  radius: number;
}) {
  if (!font || y < top || y > bottom) return null;
  const height = font.getSize() + 8;
  const width = font.measureText(label).width + 10;
  return (
    <>
      <SkiaLine
        p1={vec(left, y)}
        p2={vec(right, y)}
        color={color}
        strokeWidth={1}
      >
        <DashPathEffect intervals={[3, 3]} />
      </SkiaLine>
      <RoundedRect
        x={right + 2}
        y={y - height / 2}
        width={width}
        height={height}
        r={Math.min(radius, height / 2)}
        color={color}
      />
      <SkiaText
        x={right + 7}
        y={y + font.getSize() / 2 - 1}
        text={label}
        font={font}
        color={textColor}
      />
    </>
  );
}

type PricePress = ChartPressState<{
  x: number;
  y: Record<(typeof PRICE_KEYS)[number], number>;
}>;

/**
 * The crosshair for one pane: a vertical line at the pressed session, and
 * on the price pane a horizontal line and tag at its close; on the volume
 * pane a date tag under the plot. `x.position` is in the untransformed
 * plot, so it goes through the transform matrix here.
 */
function Crosshair({
  press,
  transform,
  top,
  bottom,
  left,
  right,
  font,
  theme,
  priceTag = false,
  dateTag = false,
}: {
  press: PricePress;
  transform: ChartTransformState;
  top: number;
  bottom: number;
  left: number;
  right: number;
  font: SkFont | null;
  theme: ChartTheme;
  priceTag?: boolean;
  dateTag?: boolean;
}) {
  const { colors, chart } = theme;
  const fontSize = font?.getSize() ?? 0;
  const tagHeight = fontSize + 8;

  const x = useDerivedValue(() => {
    const { scaleX, translateX } = getTransformComponents(
      transform.matrix.value,
    );
    return press.x.position.value * scaleX + translateX;
  });
  const opacity = useDerivedValue(() =>
    press.isActive.value && x.value >= left && x.value <= right ? 1 : 0,
  );
  const vertical1 = useDerivedValue(() => vec(x.value, top));
  const vertical2 = useDerivedValue(() => vec(x.value, bottom));
  const closeY = useDerivedValue(() => press.y.close.position.value);
  const horizontal1 = useDerivedValue(() => vec(left, closeY.value));
  const horizontal2 = useDerivedValue(() => vec(right, closeY.value));
  const priceText = useDerivedValue(() =>
    formatPrice(press.y.close.value.value),
  );
  const priceTagY = useDerivedValue(() => closeY.value - tagHeight / 2);
  const priceTextY = useDerivedValue(() => closeY.value + fontSize / 2 - 1);
  const dateText = useDerivedValue(() => {
    const label = dayLabels[press.matchedIndex.value];
    return label ?? "";
  });
  const dateWidth = useDerivedValue(() =>
    font ? font.measureText(dateText.value).width + 12 : 0,
  );
  const dateX = useDerivedValue(() => {
    const half = dateWidth.value / 2;
    return Math.min(Math.max(x.value - half, left), right - dateWidth.value);
  });
  const dateTextX = useDerivedValue(() => dateX.value + 6);

  return (
    <Group opacity={opacity}>
      <SkiaLine
        p1={vertical1}
        p2={vertical2}
        color={chart.selection.color}
        strokeWidth={1}
      >
        <DashPathEffect intervals={[4, 3]} />
      </SkiaLine>
      {priceTag ? (
        <>
          <SkiaLine
            p1={horizontal1}
            p2={horizontal2}
            color={chart.selection.color}
            strokeWidth={1}
          >
            <DashPathEffect intervals={[4, 3]} />
          </SkiaLine>
          {font ? (
            <>
              <RoundedRect
                x={right + 2}
                y={priceTagY}
                width={LABEL_WIDTH - 2}
                height={tagHeight}
                r={4}
                color={colors.text}
              />
              <SkiaText
                x={right + 7}
                y={priceTextY}
                text={priceText}
                font={font}
                color={colors.background}
              />
            </>
          ) : null}
        </>
      ) : null}
      {dateTag && font ? (
        <>
          <RoundedRect
            x={dateX}
            y={bottom + 1}
            width={dateWidth}
            height={fontSize + 5}
            r={4}
            color={colors.text}
          />
          <SkiaText
            x={dateTextX}
            y={bottom + 1 + (fontSize + 5) / 2 + fontSize / 2 - 1}
            text={dateText}
            font={font}
            color={colors.background}
          />
        </>
      ) : null}
    </Group>
  );
}

/**
 * The values of the pressed session, or of the last one at rest: date,
 * open/high/low/close, change from the previous close, volume and the
 * moving averages. Every string is derived on the UI thread.
 */
function Legend({
  press,
  x,
  y,
  font,
  theme,
}: {
  press: PricePress;
  x: number;
  y: number;
  font: SkFont | null;
  theme: ChartTheme;
}) {
  const { colors, chart } = theme;
  const index = useDerivedValue(() => {
    const matched = press.matchedIndex.value;
    return press.isActive.value && matched >= 0 ? matched : COUNT - 1;
  });
  const values = useDerivedValue(() => {
    const i = index.value;
    return `${dayLabels[i] ?? ""}  O ${formatPrice(opens[i] ?? 0)}  H ${formatPrice(
      highs[i] ?? 0,
    )}  L ${formatPrice(lows[i] ?? 0)}  C ${formatPrice(closes[i] ?? 0)}`;
  });
  const changeValue = useDerivedValue(() => {
    const close = closes[index.value];
    const previous = closes[index.value - 1];
    return close !== undefined && previous !== undefined ? close - previous : 0;
  });
  const changeText = useDerivedValue(() => {
    const i = index.value;
    const delta = changeValue.value;
    const volume = formatVolume(volumes[i] ?? 0);
    const previous = closes[i - 1];
    if (previous === undefined) return `–  Vol ${volume}`;
    const percent = (delta / previous) * 100;
    return `${delta >= 0 ? "+" : "−"}${Math.abs(delta).toFixed(2)} (${
      delta >= 0 ? "+" : "−"
    }${Math.abs(percent).toFixed(2)}%)  Vol ${volume}`;
  });
  const changeColor = useDerivedValue(() => {
    if (index.value === 0) return colors.textMuted;
    return changeValue.value >= 0 ? colors.positive : colors.negative;
  });
  const sma20Text = useDerivedValue(() => {
    const value = sma20Values[index.value] ?? -1;
    return value < 0 ? "SMA 20 –" : `SMA 20 ${formatPrice(value)}`;
  });
  const sma50Text = useDerivedValue(() => {
    const value = sma50Values[index.value] ?? -1;
    return value < 0 ? "SMA 50 –" : `SMA 50 ${formatPrice(value)}`;
  });
  if (!font) return null;
  const line = font.getSize() + 4;
  const sma50X = x + font.measureText("SMA 20 000.00").width + 12;
  return (
    <>
      <SkiaText x={x} y={y} text={values} font={font} color={colors.text} />
      <SkiaText
        x={x}
        y={y + line}
        text={changeText}
        font={font}
        color={changeColor}
      />
      <SkiaText
        x={x}
        y={y + line * 2}
        text={sma20Text}
        font={font}
        color={chart.palette.categorical[1]}
      />
      <SkiaText
        x={sma50X}
        y={y + line * 2}
        text={sma50Text}
        font={font}
        color={chart.palette.categorical[2]}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  wrap: { flexWrap: "wrap" },
  swatch: { width: 12, height: 3, borderRadius: 2 },
});
