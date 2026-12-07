/**
 * Traffic heatmap: road congestion by weekday and two-hour block as a grid
 * of coloured cells. Tap a cell to read it; tap it again to clear.
 *
 * Chart: heatmap. APIs: CartesianChart, StackedBar, useChartPressState.
 * - The grid is a `StackedBar` with one series per weekday, each worth 1,
 *   so every column is a stack of equal cells. `barOptions` colours each
 *   cell from the sequential palette by its congestion; a `Paint` child
 *   strokes each cell in the card colour, so the cells have gaps.
 * - Sunday is the first series, so it sits at the bottom and Monday at the
 *   top; the y labels map each row's centre to its day.
 * - `domain.x` runs a half block past the first and last block:
 *   `tickValues` alone would end the x domain at the last tick.
 * - `chartPressConfig.tap.target: "mark"` hits the cell under the tap: the
 *   press state's `matchedIndex` is the block and `yIndex` the series.
 *   A tap on another day in the selected column selects that cell; a tap
 *   on the selected cell clears it.
 * - A long-press drag previews cells (`isActive`); the readout keeps the
 *   selected cell until the drag ends.
 */
import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { runOnJS, useAnimatedReaction } from "react-native-reanimated";
import { Paint, useFont } from "react-native-skia";
import { CartesianChart, StackedBar, useChartPressState } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { BLOCKS, WEEKDAYS, congestion } from "../../../data/city/traffic";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { itemAt } from "../../../utils/arrays";

export const meta = {
  id: "city/traffic-heatmap",
  title: "Traffic heatmap",
  summary:
    "Road congestion by weekday and time of day as a grid of stacked cells; tap a cell to read it.",
  section: "city",
  chartType: "heatmap",
  apis: ["CartesianChart", "StackedBar", "useChartPressState"],
  features: ["selection", "hit-target"],
  themes: ["default", "apple", "material"],
  route: "/gallery/city/traffic-heatmap",
} as const satisfies GalleryMeta;

const ROWS = WEEKDAYS.length;
/** Series s is the weekday `ROWS - 1 - s`: Sunday at the bottom. */
const SERIES = ["s0", "s1", "s2", "s3", "s4", "s5", "s6"] as const;
const dayOfSeries = (series: number) => ROWS - 1 - series;
const data = BLOCKS.map((start) => ({
  start,
  s0: 1,
  s1: 1,
  s2: 1,
  s3: 1,
  s4: 1,
  s5: 1,
  s6: 1,
}));

const LEVELS = ["Free", "Light", "Busy", "Heavy", "Jammed"];
const congestionAt = (day: number, block: number) =>
  itemAt(itemAt(congestion, day), block);
const levelOf = (value: number) => Math.min(4, Math.floor(value / 20));
const formatBlock = (start: number) =>
  `${String(start).padStart(2, "0")}:00–${String((start + 2) % 24).padStart(2, "0")}:00`;

type Cell = { block: number; day: number };

export default function TrafficHeatmap() {
  const { colors, type, space, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  // `matchedIndex * 10 + yIndex` of the selected cell, or -1. The mapper
  // returns -2 during a drag, which keeps the current cell.
  const [code, setCode] = React.useState(-1);
  const { state } = useChartPressState({
    x: 0,
    y: { s0: 0, s1: 0, s2: 0, s3: 0, s4: 0, s5: 0, s6: 0 },
  });

  useAnimatedReaction(
    () => {
      if (state.isActive.value) return -2;
      const block = state.matchedIndex.value;
      const series = state.yIndex.value;
      return state.isSelected.value && block >= 0 && series >= 0
        ? block * 10 + series
        : -1;
    },
    (next, previous) => {
      if (next !== -2 && next !== previous) runOnJS(setCode)(next);
    },
  );

  const cell: Cell | null =
    code < 0
      ? null
      : { block: Math.floor(code / 10), day: dayOfSeries(code % 10) };

  const scale = chart.palette.sequential;
  const value = cell ? congestionAt(cell.day, cell.block) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {cell
            ? `${WEEKDAYS[cell.day]} ${formatBlock(itemAt(BLOCKS, cell.block))}`
            : "Tap a cell"}
        </Text>
        <Text
          testID="traffic-heatmap-callout"
          style={[type.display, { color: colors.text }]}
        >
          {value == null ? "–" : `+${value}%`}
          <Text
            style={[
              type.body,
              { color: colors.textMuted, lineHeight: undefined },
            ]}
          >
            {value == null
              ? " extra travel time"
              : ` extra travel time · ${LEVELS[levelOf(value)]}`}
          </Text>
        </Text>
        <View style={{ height: 260 }}>
          <CartesianChart
            data={data}
            xKey="start"
            yKeys={[...SERIES]}
            categoryLayout="band"
            domain={{ x: [-1, 23], y: [0, ROWS] }}
            chartPressState={state}
            chartPressConfig={{ tap: { target: "mark" } }}
            xAxis={{
              font,
              tickValues: [0, 6, 12, 18],
              tickCount: 4,
              formatXLabel: (start) => `${String(start).padStart(2, "0")}:00`,
              labelColor: chart.axis.labelColor,
              lineWidth: 0,
            }}
            yAxis={[
              {
                font,
                tickValues: SERIES.map((_, series) => series + 0.5),
                tickCount: ROWS,
                labelColor: chart.axis.labelColor,
                lineWidth: 0,
                formatYLabel: (row) =>
                  WEEKDAYS[dayOfSeries(Math.floor(row))] ?? "",
              },
            ]}
            frame={{ lineWidth: 0 }}
          >
            {({ points, chartBounds }) => (
              <StackedBar
                points={SERIES.map((key) => points[key])}
                chartBounds={chartBounds}
                innerPadding={0.08}
                barOptions={({ seriesIndex, datumIndex }) => {
                  const day = dayOfSeries(seriesIndex);
                  const level = levelOf(congestionAt(day, datumIndex));
                  const picked =
                    cell != null &&
                    cell.day === day &&
                    cell.block === datumIndex;
                  return {
                    color: scale[level],
                    opacity:
                      cell == null || picked ? 1 : chart.selection.dimOpacity,
                    children: (
                      <Paint
                        style="stroke"
                        strokeWidth={2}
                        color={colors.surface}
                      />
                    ),
                  };
                }}
              />
            )}
          </CartesianChart>
        </View>
        <View style={[styles.row, { gap: space.s }]}>
          {LEVELS.map((label, level) => (
            <View key={label} style={[styles.row, { gap: space.xs }]}>
              <View
                style={[styles.swatch, { backgroundColor: scale[level] }]}
              />
              <Text style={[type.caption, { color: colors.textMuted }]}>
                {label}
              </Text>
            </View>
          ))}
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap" },
  swatch: { width: 12, height: 12, borderRadius: 2 },
});
