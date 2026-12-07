/**
 * Data morph: one city's monthly climate as an area and as bars. Pick a
 * measure and both charts morph to the new data and y domain. Replay
 * morphs from the previous measure again; on mount, from rain.
 *
 * Chart: area + bar. APIs: Area, Bar, CartesianChart, Line.
 *
 * - The data keeps the same months and one `value` key, so every path
 *   keeps its shape and `animate` interpolates it point by point.
 * - The y domain changes with the data; the marks animate to the new
 *   scale, the axis labels change at once.
 */
import * as React from "react";
import { Text, View } from "react-native";
import {
  DashPathEffect,
  LinearGradient,
  useFont,
  vec,
} from "react-native-skia";
import { Area, Bar, CartesianChart, Line } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryButton,
  GalleryCard,
  GalleryScreen,
  GallerySegmented,
} from "../../../components/gallery/GalleryScreen";
import { useReplay } from "../../../components/gallery/useReplay";
import { monthlyClimate } from "../../../data/weather/climate";
import { useChartTheme } from "../../../design";
import { formatNumber } from "../../../gallery/format";
import type { GalleryMeta } from "../../../gallery/meta";
import { findItem } from "../../../utils/arrays";

export const meta = {
  id: "animation/data-morph",
  title: "Data morph",
  summary:
    "Monthly climate as an area and bars that morph between measures and y domains; replay the last morph.",
  section: "animation",
  chartType: "area",
  apis: ["Area", "Bar", "CartesianChart", "Line"],
  features: ["animate", "data-morph"],
  themes: ["default", "apple", "material"],
  route: "/gallery/animation/data-morph",
} as const satisfies GalleryMeta;

const MEASURES = [
  { id: "temperature", label: "Temp", unit: "°C", title: "Mean temperature" },
  { id: "rain", label: "Rain", unit: " mm", title: "Precipitation" },
  { id: "humidity", label: "Humidity", unit: "%", title: "Relative humidity" },
] as const;
type MeasureId = (typeof MEASURES)[number]["id"];

const VALUES: Record<
  MeasureId,
  (m: (typeof monthlyClimate)[number]) => number
> = {
  temperature: (month) => month.mean,
  rain: (month) => month.precipitation,
  humidity: (month) => month.humidity,
};

const measureData = (id: MeasureId) =>
  monthlyClimate.map((month) => ({
    month: month.label,
    value: VALUES[id](month),
  }));

const MORPH = { type: "timing", duration: 600 } as const;

export default function DataMorph() {
  const { colors, type, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const [measure, setMeasure] = React.useState<MeasureId>("temperature");
  const [previous, setPrevious] = React.useState<MeasureId>("rain");
  const { ready, run, replay, probe } = useReplay(font !== null, 2);

  const shown = ready ? measure : previous;
  const data = measureData(shown);
  const info = findItem(MEASURES, (option) => option.id === measure);
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;
  const axes = {
    xAxis: {
      font,
      labelColor: chart.axis.labelColor,
      lineWidth: 0,
      tickCount: monthlyClimate.length,
      formatXLabel: (label: string) => label.slice(0, 1),
    },
    yAxis: [
      {
        font,
        axisSide: "right" as const,
        tickCount: 4,
        formatYLabel: (value: number) => formatNumber(value, 0),
        labelColor: chart.axis.labelColor,
        lineColor: chart.grid.color,
        lineWidth: chart.grid.width,
        linePathEffect: gridDash,
      },
    ],
    frame: { lineWidth: 0 },
    padding: { left: 0, right: 0, top: 4, bottom: 0 },
  };

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {`${info.title} (${info.unit.trim()}), monthly normals`}
        </Text>
        <View style={{ height: 180 }} testID="data-morph-area">
          <CartesianChart
            data={data}
            xKey="month"
            yKeys={["value"]}
            domain={{ y: [0] }}
            domainPadding={{ top: 12, left: 12, right: 12 }}
            {...axes}
          >
            {({ points, chartBounds }) => (
              <React.Fragment key={run}>
                <Area
                  points={points.value}
                  y0={chartBounds.bottom}
                  curveType={chart.mark.curve}
                  animate={MORPH}
                >
                  <LinearGradient
                    start={vec(0, chartBounds.top)}
                    end={vec(0, chartBounds.bottom)}
                    colors={[`${colors.accent}55`, `${colors.accent}00`]}
                  />
                </Area>
                <Line
                  points={points.value}
                  color={colors.accent}
                  strokeWidth={chart.mark.strokeWidth}
                  curveType={chart.mark.curve}
                  animate={MORPH}
                />
                {probe(0)}
              </React.Fragment>
            )}
          </CartesianChart>
        </View>
        <View style={{ height: 160 }} testID="data-morph-bars">
          <CartesianChart
            data={data}
            xKey="month"
            yKeys={["value"]}
            domain={{ y: [0] }}
            domainPadding={{ top: 12, left: 12, right: 12 }}
            {...axes}
          >
            {({ points, chartBounds }) => (
              <>
                <Bar
                  key={run}
                  points={points.value}
                  chartBounds={chartBounds}
                  color={chart.palette.categorical[1]}
                  innerPadding={0.3}
                  roundedCorners={{
                    topLeft: chart.mark.barRadius,
                    topRight: chart.mark.barRadius,
                  }}
                  animate={MORPH}
                />
                {probe(1)}
              </>
            )}
          </CartesianChart>
        </View>
        <GallerySegmented
          options={MEASURES}
          selected={measure}
          onSelect={(next) => {
            if (next === measure) return;
            setPrevious(measure);
            setMeasure(next);
          }}
          testID="data-morph-measure"
        />
        <GalleryButton
          label="Replay"
          onPress={replay}
          testID="data-morph-replay"
        />
      </GalleryCard>
    </GalleryScreen>
  );
}
