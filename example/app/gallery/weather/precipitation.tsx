/**
 * Monthly precipitation: one bar per month with its value on top, and the
 * wettest month at full opacity.
 *
 * Chart: bar with value labels. APIs: Bar, CartesianChart.
 * `labels` on `Bar` draws each value above its bar; the wettest month is a
 * second `<Bar>` with one point; both bars set `barCount` so they share
 * one width. `yAxis={[{ lineWidth: 0 }]}` hides the default y grid.
 */
import * as React from "react";
import { Text, View } from "react-native";
import { useFont } from "react-native-skia";
import { Bar, CartesianChart } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { monthlyClimate } from "../../../data/weather/climate";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";

export const meta = {
  id: "weather/precipitation",
  title: "Precipitation",
  summary:
    "Monthly rainfall as bars with value labels; the wettest month stands out.",
  section: "weather",
  chartType: "bar",
  apis: ["Bar", "CartesianChart"],
  features: [],
  themes: ["default", "apple", "material"],
  route: "/gallery/weather/precipitation",
} as const satisfies GalleryMeta;

const total = monthlyClimate.reduce((sum, m) => sum + m.precipitation, 0);
const wettestMonth = monthlyClimate.reduce((best, month) =>
  month.precipitation > best.precipitation ? month : best,
);
const wettest = monthlyClimate.indexOf(wettestMonth);

export default function Precipitation() {
  const { colors, type, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const barColor = chart.palette.categorical[0];
  const corners = {
    topLeft: Math.min(chart.mark.barRadius, 4),
    topRight: Math.min(chart.mark.barRadius, 4),
  };

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {`Total this year, wettest in ${wettestMonth.label}`}
        </Text>
        <Text
          testID="precipitation-callout"
          style={[type.display, { color: colors.text }]}
        >
          {total}
          <Text
            style={[
              type.body,
              { color: colors.textMuted, lineHeight: undefined },
            ]}
          >
            {" "}
            mm
          </Text>
        </Text>
        <View style={{ height: 260 }}>
          <CartesianChart
            data={monthlyClimate}
            xKey="label"
            yKeys={["precipitation"]}
            domain={{ y: [0] }}
            domainPadding={{ left: 12, right: 12, top: 24 }}
            xAxis={{
              font,
              tickCount: monthlyClimate.length,
              labelColor: chart.axis.labelColor,
              lineWidth: 0,
              formatXLabel: (label) => label.slice(0, 1),
            }}
            yAxis={[{ lineWidth: 0 }]}
            frame={{ lineWidth: 0 }}
          >
            {({ points, chartBounds }) => (
              <>
                <Bar
                  points={points.precipitation}
                  barCount={points.precipitation.length}
                  chartBounds={chartBounds}
                  color={barColor}
                  opacity={0.55}
                  innerPadding={0.3}
                  roundedCorners={corners}
                  labels={{
                    position: "top",
                    font,
                    color: chart.axis.labelColor,
                  }}
                />
                <Bar
                  points={points.precipitation.slice(wettest, wettest + 1)}
                  barCount={points.precipitation.length}
                  chartBounds={chartBounds}
                  color={barColor}
                  innerPadding={0.3}
                  roundedCorners={corners}
                />
              </>
            )}
          </CartesianChart>
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}
