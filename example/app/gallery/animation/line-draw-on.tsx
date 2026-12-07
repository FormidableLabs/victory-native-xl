/**
 * Line draw-on: a year of daily highs and lows drawn from left to right,
 * the low line a little after the high line. Replay draws them again.
 *
 * Chart: line. APIs: CartesianChart, Line.
 *
 * - `Line` passes `end` to its Skia path. A shared value from 0 to 1 draws
 *   that fraction of the path on the UI thread; React does not re-render.
 * - `withDelay` staggers the second line.
 */
import * as React from "react";
import { Text, View } from "react-native";
import {
  Easing,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { DashPathEffect, useFont } from "react-native-skia";
import { CartesianChart, Line } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryButton,
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { dailyTemperature } from "../../../data/weather/daily";
import { useChartTheme } from "../../../design";
import { formatDegrees } from "../../../gallery/format";
import type { GalleryMeta } from "../../../gallery/meta";
import { firstItem, lastItem } from "../../../utils/arrays";

export const meta = {
  id: "animation/line-draw-on",
  title: "Line draw-on",
  summary:
    "A year of highs and lows drawn from left to right with a shared value; replay to draw again.",
  section: "animation",
  chartType: "line",
  apis: ["CartesianChart", "Line"],
  features: ["animate"],
  themes: ["default", "apple", "material"],
  route: "/gallery/animation/line-draw-on",
} as const satisfies GalleryMeta;

const DRAW = { duration: 1400, easing: Easing.inOut(Easing.cubic) };
const MONTH_STARTS = Array.from({ length: 12 }, (_, month) =>
  Date.UTC(2025, month, 1),
);
const FIRST = firstItem(dailyTemperature).date;
const LAST = lastItem(dailyTemperature).date;

export default function LineDrawOn() {
  const { type, chart } = useChartTheme();
  const warm = lastItem(chart.palette.diverging);
  const cool = chart.palette.diverging[0];
  const font = useFont(inter, chart.axis.fontSize);
  const highEnd = useSharedValue(0);
  const lowEnd = useSharedValue(0);
  const [runs, setRuns] = React.useState(0);

  React.useEffect(() => {
    highEnd.set(0);
    lowEnd.set(0);
    highEnd.set(withTiming(1, DRAW));
    lowEnd.set(withDelay(250, withTiming(1, DRAW)));
  }, [runs, highEnd, lowEnd]);

  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <View style={{ height: 260 }} testID="line-draw-on-chart">
          <CartesianChart
            data={dailyTemperature}
            xKey="date"
            yKeys={["high", "low"]}
            domain={{ x: [FIRST, LAST] }}
            domainPadding={{ top: 8, bottom: 8 }}
            padding={{ left: 0, right: 0, top: 4, bottom: 0 }}
            xAxis={{
              font,
              tickValues: MONTH_STARTS.filter((_, month) => month % 3 === 0),
              formatXLabel: (date) =>
                new Date(date).toLocaleString("en-US", {
                  month: "short",
                  timeZone: "UTC",
                }),
              labelColor: chart.axis.labelColor,
              lineWidth: 0,
            }}
            yAxis={[
              {
                yKeys: ["high", "low"],
                font,
                axisSide: "right",
                tickCount: 5,
                formatYLabel: (value) => formatDegrees(value ?? 0),
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
              },
            ]}
            frame={{ lineWidth: 0 }}
          >
            {({ points }) => (
              <>
                <Line
                  points={points.high}
                  color={warm}
                  strokeWidth={1.75}
                  curveType="natural"
                  end={highEnd}
                />
                <Line
                  points={points.low}
                  color={cool}
                  strokeWidth={1.75}
                  curveType="natural"
                  end={lowEnd}
                />
              </>
            )}
          </CartesianChart>
        </View>
        <Text style={type.caption}>
          <Text style={{ color: warm, fontWeight: "600" }}>Daily high</Text>
          {"   "}
          <Text style={{ color: cool, fontWeight: "600" }}>Daily low</Text>
        </Text>
        <GalleryButton
          label="Replay"
          onPress={() => setRuns((count) => count + 1)}
          testID="line-draw-on-replay"
        />
      </GalleryCard>
    </GalleryScreen>
  );
}
