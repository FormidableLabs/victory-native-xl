/**
 * Station entries: weekday entries at all 30 rail stations, busiest first,
 * on a log scale. The chart shows eight stations; drag sideways to see the
 * rest. A pan comes to rest on a whole station and springs back at the
 * ends.
 *
 * Chart: bar. APIs: Bar, CartesianChart, useChartTransformState.
 * - `yAxis` `scale: "log"` spaces each power of ten evenly, so the
 *   busiest hub and the quietest halt both read. Zero has no place on a
 *   log axis, so the bars start at the plot's bottom. Under a pan the axis
 *   hides labels on the plot's edges, so the domain runs a little past the
 *   first and last tick.
 * - The axis measures only the labels in the first view. `padding.bottom`
 *   leaves room for longer names that a pan brings in.
 * - `viewport` shows eight categories; `transformConfig.pan` moves along
 *   x only.
 * - `snap.x: "category"` eases the left edge onto a whole station after a
 *   pan; `overscroll: "rubberBand"` lets a pan pass the first or last
 *   station, resisted, and springs back.
 * - When the view rests (`transformState.phase` is "idle"),
 *   `transformState.window` gives the visible stations for the readout.
 */
import * as React from "react";
import { Text, View } from "react-native";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import { DashPathEffect, useFont } from "react-native-skia";
import {
  Bar,
  CartesianChart,
  useChartTransformState,
  type ChartTransformConfig,
} from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { stationEntries } from "../../../data/city/stations";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { itemAt } from "../../../utils/arrays";

export const meta = {
  id: "city/station-entries",
  title: "Station entries",
  summary:
    "Weekday entries at 30 stations on a log scale; drag to pan, and the view snaps to a station.",
  section: "city",
  chartType: "bar",
  apis: [
    "Bar",
    "CartesianChart",
    "ChartTransformConfig",
    "useChartTransformState",
  ],
  features: ["log-scale", "pan-zoom", "snap", "rubber-band"],
  themes: ["default", "apple", "material"],
  route: "/gallery/city/station-entries",
} as const satisfies GalleryMeta;

const VISIBLE = 8;
const COUNT = stationEntries.length;
const LOG_TICKS = [100, 1_000, 10_000, 100_000];

const formatTick = (value: number) =>
  value >= 1_000 ? `${value / 1_000}k` : String(value);
const formatEntries = (value: number) => {
  if (value >= 10_000) return `${Math.round(value / 1_000)}k`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(Math.round(value));
};

const TRANSFORM_CONFIG: ChartTransformConfig = {
  pan: { dimensions: "x" },
  pinch: { enabled: false },
  panBounds: { x: "data" },
  overscroll: "rubberBand",
  snap: { x: "category" },
};

export default function StationEntries() {
  const { colors, type, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const { state: transform } = useChartTransformState();
  const [first, setFirst] = React.useState(0);

  useAnimatedReaction(
    () => (transform.phase.value === "idle" ? transform.window.value.x : null),
    (visible, previous) => {
      if (!visible || visible[0] === previous?.[0]) return;
      // `window.x` is fractions of the `viewport` window, which is VISIBLE
      // categories wide and starts half a category before the first.
      runOnJS(setFirst)(
        Math.max(
          0,
          Math.min(COUNT - VISIBLE, Math.round(visible[0] * VISIBLE)),
        ),
      );
    },
  );

  const last = Math.min(COUNT, first + VISIBLE) - 1;
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {`Stations ${first + 1}–${last + 1} of ${COUNT}`}
        </Text>
        <Text
          testID="station-entries-callout"
          style={[type.display, { color: colors.text }]}
        >
          {`${itemAt(stationEntries, first).station} – ${itemAt(stationEntries, last).station}`}
        </Text>
        <View style={{ height: 280 }} testID="station-entries-chart">
          <CartesianChart
            data={stationEntries}
            xKey="station"
            yKeys={["entries"]}
            categoryLayout="band"
            domain={{ y: [50, 200_000] }}
            padding={{ bottom: 16 }}
            viewport={{ x: [-0.5, VISIBLE - 0.5] }}
            transformState={transform}
            transformConfig={TRANSFORM_CONFIG}
            xAxis={{
              font,
              tickCount: VISIBLE,
              enableRescaling: true,
              labelRotate: 45,
              labelColor: chart.axis.labelColor,
              lineWidth: 0,
              tickColor: chart.axis.tickColor,
              tickWidth: chart.axis.tickWidth,
            }}
            yAxis={[
              {
                font,
                scale: "log",
                tickValues: LOG_TICKS,
                tickCount: LOG_TICKS.length,
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
                formatYLabel: formatTick,
              },
            ]}
            frame={{
              lineColor: chart.frame.color,
              lineWidth: chart.frame.width,
            }}
          >
            {({ points, chartBounds }) => (
              <Bar
                points={points.entries}
                chartBounds={chartBounds}
                innerPadding={0.3}
                color={chart.palette.categorical[0]}
                roundedCorners={{
                  topLeft: chart.mark.barRadius,
                  topRight: chart.mark.barRadius,
                }}
                labels={{
                  position: "top",
                  font,
                  color: colors.textMuted,
                  formatLabel: (value) => formatEntries(Number(value)),
                }}
              />
            )}
          </CartesianChart>
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}
