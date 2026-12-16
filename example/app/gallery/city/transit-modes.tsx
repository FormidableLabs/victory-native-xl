/**
 * Transit by mode: weekday trips by bus, rail and bike share for each
 * month, as grouped bars. Tap a month's bars, or the space above them, to
 * select the month; tap it again to clear.
 *
 * Chart: grouped bars. APIs: BarGroup, CartesianChart, useChartPressState.
 * - `chartPressConfig.tap.target: "lane"` hits a bar whose width holds the
 *   tap, also above a short bar, so the small bike-share bars are easy to
 *   tap. Between groups a tap misses.
 * - The selection is the month. A tap does not say which bar of the group
 *   it hit (the press state's `yIndex` is for stacked bars), so the
 *   readout lists every mode.
 * - The selected month gets a band drawn behind its bars in the render
 *   function; `BarGroup.Bar` colours are per series, so a single group
 *   cannot dim on its own.
 */
import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { DashPathEffect, Rect, useFont } from "react-native-skia";
import { BarGroup, CartesianChart, useChartPressState } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import {
  TRANSIT_LABELS,
  TRANSIT_MODES,
  transitByMonth,
} from "../../../data/city/transit";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";

export const meta = {
  id: "city/transit-modes",
  title: "Transit by mode",
  summary:
    "Weekday trips by mode and month as grouped bars; tap a month's bars, or the lane above them, to select it.",
  section: "city",
  chartType: "bar-group",
  apis: ["BarGroup", "CartesianChart", "useChartPressState"],
  features: ["selection", "hit-target"],
  themes: ["default", "soft", "tonal"],
  route: "/gallery/city/transit-modes",
} as const satisfies GalleryMeta;

const yMax =
  Math.ceil(
    Math.max(...transitByMonth.flatMap((m) => [m.bus, m.rail, m.bike])) / 50,
  ) * 50;
const EDGE = 28;

export default function TransitModes() {
  const { colors, type, space, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const [selected, setSelected] = React.useState<number | null>(null);
  const [plotWidth, setPlotWidth] = React.useState(0);
  const { state } = useChartPressState(
    { x: "", y: { bus: 0, rail: 0, bike: 0 } },
    { onSelectionChange: setSelected },
  );
  // BarGroup sizes each group from the plot width, so a fixed edge cuts
  // the first and last groups on a wide plot. Half a month's share of the
  // width always holds half a group.
  const edge = Math.max(EDGE, plotWidth / (2 * transitByMonth.length));

  const month = selected == null ? undefined : transitByMonth[selected];
  const total = month ? month.bus + month.rail + month.bike : undefined;
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {month ? `${month.month} · all modes` : "Tap a month's bars"}
        </Text>
        <Text
          testID="transit-modes-callout"
          style={[type.display, { color: colors.text }]}
        >
          {total == null ? "–" : `${total}k`}
          <Text
            style={[
              type.body,
              { color: colors.textMuted, lineHeight: undefined },
            ]}
          >
            {" "}
            trips per weekday
          </Text>
        </Text>
        <View style={{ height: 260 }}>
          <CartesianChart
            data={transitByMonth}
            xKey="month"
            yKeys={["bus", "rail", "bike"]}
            domain={{ y: [0, yMax] }}
            domainPadding={{ left: edge, right: edge }}
            onChartBoundsChange={({ left, right }) =>
              setPlotWidth(right - left)
            }
            chartPressState={state}
            chartPressConfig={{ tap: { target: "lane" } }}
            xAxis={{
              font,
              tickCount: transitByMonth.length,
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
                formatYLabel: (value) => `${value}k`,
              },
            ]}
            frame={{
              lineColor: chart.frame.color,
              lineWidth: chart.frame.width,
            }}
          >
            {({ points, chartBounds }) => {
              const step =
                (chartBounds.right - chartBounds.left - 2 * edge) /
                (transitByMonth.length - 1);
              const centre =
                selected == null ? undefined : points.bus[selected]?.x;
              return (
                <>
                  {centre == null ? null : (
                    <Rect
                      x={centre - step / 2}
                      y={chartBounds.top}
                      width={step}
                      height={chartBounds.bottom - chartBounds.top}
                      color={colors.text}
                      opacity={0.07}
                    />
                  )}
                  <BarGroup
                    chartBounds={chartBounds}
                    betweenGroupPadding={0.3}
                    withinGroupPadding={0.1}
                    roundedCorners={{
                      topLeft: chart.mark.barRadius,
                      topRight: chart.mark.barRadius,
                    }}
                  >
                    {TRANSIT_MODES.map((key, index) => (
                      <BarGroup.Bar
                        key={key}
                        points={points[key]}
                        color={chart.palette.categorical[index]}
                      />
                    ))}
                  </BarGroup>
                </>
              );
            }}
          </CartesianChart>
        </View>
        <View style={[styles.legend, { gap: space.m }]}>
          {TRANSIT_MODES.map((key, index) => (
            <View key={key} style={[styles.row, { gap: space.xs }]}>
              <View
                style={[
                  styles.swatch,
                  { backgroundColor: chart.palette.categorical[index] },
                ]}
              />
              <Text
                testID={`transit-modes-${key}`}
                style={[type.caption, { color: colors.textMuted }]}
              >
                {month
                  ? `${TRANSIT_LABELS[key]} ${month[key]}k`
                  : TRANSIT_LABELS[key]}
              </Text>
            </View>
          ))}
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: "row", flexWrap: "wrap" },
  row: { flexDirection: "row", alignItems: "center" },
  swatch: { width: 10, height: 10, borderRadius: 2 },
});
