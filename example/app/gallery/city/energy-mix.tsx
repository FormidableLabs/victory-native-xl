/**
 * Energy mix: a city's electricity supply by source over one day, as a
 * stacked area. Press and drag to read an hour; release to keep it.
 *
 * Chart: stacked area. APIs: CartesianChart, StackedArea,
 * useChartPressState.
 * - `StackedArea` stacks its `points` arrays in order, bottom first. The
 *   chart's y domain comes from single series, so `domain.y` is set from
 *   the largest hourly total.
 * - `chartPressConfig.selectOnRelease` ends a press by selecting the hour
 *   it showed; `onSelectionChange` keeps that hour in React state. Without
 *   it the readout would return to the previous selection.
 */
import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import { DashPathEffect, Line, useFont, vec } from "react-native-skia";
import {
  CartesianChart,
  StackedArea,
  useChartPressState,
} from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import {
  ENERGY_LABELS,
  energyMix,
  energyTotal,
  type EnergySource,
} from "../../../data/city/energy";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { itemAt } from "../../../utils/arrays";

export const meta = {
  id: "city/energy-mix",
  title: "Energy mix",
  summary:
    "Electricity supply by source over a day as a stacked area; press and release to keep an hour.",
  section: "city",
  chartType: "stacked-area",
  apis: ["CartesianChart", "StackedArea", "useChartPressState"],
  features: ["press", "selection", "select-on-release"],
  themes: ["default", "apple", "material"],
  route: "/gallery/city/energy-mix",
} as const satisfies GalleryMeta;

/** Bottom of the stack first: steady sources under variable ones. */
const STACK: readonly EnergySource[] = ["hydro", "wind", "solar", "gas"];
const PEAK_HOUR = energyMix.reduce((peak, row) =>
  energyTotal(row) > energyTotal(peak) ? row : peak,
).hour;
const yMax = Math.ceil(Math.max(...energyMix.map(energyTotal)) / 200) * 200;

const formatHour = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
const formatMw = (mw: number) =>
  `${String(Math.round(mw)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} MW`;

export default function EnergyMix() {
  const { colors, type, space, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const [selected, setSelected] = React.useState<number | null>(PEAK_HOUR);
  const [pressed, setPressed] = React.useState(-1);
  const { state } = useChartPressState(
    { x: 0, y: { solar: 0, wind: 0, hydro: 0, gas: 0 } },
    { initialSelectedIndex: PEAK_HOUR, onSelectionChange: setSelected },
  );

  useAnimatedReaction(
    () => (state.isActive.value ? state.matchedIndex.value : -1),
    (index, previous) => {
      if (index !== previous) runOnJS(setPressed)(index);
    },
  );

  const shown = pressed >= 0 ? pressed : selected;
  const row = shown == null ? undefined : energyMix[shown];
  const colorOf = (source: EnergySource) =>
    itemAt(chart.palette.categorical, STACK.indexOf(source));
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {row
            ? `${formatHour(row.hour)}${pressed >= 0 ? "" : " · selected"}`
            : "Press the chart"}
        </Text>
        <Text
          testID="energy-mix-callout"
          style={[type.display, { color: colors.text }]}
        >
          {row ? formatMw(energyTotal(row)) : "–"}
        </Text>
        <View style={{ height: 260 }}>
          <CartesianChart
            data={energyMix}
            xKey="hour"
            yKeys={["solar", "wind", "hydro", "gas"]}
            domain={{ x: [0, 23], y: [0, yMax] }}
            chartPressState={state}
            chartPressConfig={{ selectOnRelease: true }}
            xAxis={{
              font,
              tickValues: [0, 6, 12, 18, 23],
              tickCount: 5,
              formatXLabel: (hour) => formatHour(hour),
              labelColor: chart.axis.labelColor,
              lineColor: chart.grid.color,
              lineWidth: chart.grid.vertical ? chart.grid.width : 0,
              tickColor: chart.axis.tickColor,
              tickWidth: chart.axis.tickWidth,
            }}
            yAxis={[
              {
                font,
                tickCount: 5,
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
                formatYLabel: (value) => String(value),
              },
            ]}
            frame={{
              lineColor: chart.frame.color,
              lineWidth: chart.frame.width,
            }}
          >
            {({ points, chartBounds }) => {
              const x = shown == null ? undefined : points.gas[shown]?.x;
              return (
                <>
                  <StackedArea
                    points={STACK.map((source) => points[source])}
                    y0={chartBounds.bottom}
                    colors={STACK.map(colorOf)}
                    curveType="natural"
                    areaOptions={() => ({ opacity: 0.9 })}
                  />
                  {x == null ? null : (
                    <Line
                      p1={vec(x, chartBounds.top)}
                      p2={vec(x, chartBounds.bottom)}
                      color={colors.text}
                      strokeWidth={chart.selection.indicatorWidth}
                    />
                  )}
                </>
              );
            }}
          </CartesianChart>
        </View>
        <View style={{ gap: space.xs }}>
          {[...STACK].reverse().map((source) => (
            <View key={source} style={[styles.row, { gap: space.s }]}>
              <View
                style={[styles.swatch, { backgroundColor: colorOf(source) }]}
              />
              <Text style={[type.body, styles.label, { color: colors.text }]}>
                {ENERGY_LABELS[source]}
              </Text>
              <Text
                testID={`energy-mix-${source}`}
                style={[type.body, { color: colors.textMuted }]}
              >
                {row ? formatMw(row[source]) : "–"}
              </Text>
            </View>
          ))}
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  label: { flex: 1 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
});
