/**
 * Activity split: a week's active minutes by activity as a donut with gaps
 * and rounded slice corners. Tap a slice to select it; tap it again to clear.
 *
 * Chart: donut. APIs: PolarChart, Pie, usePolarPressState.
 * `Pie.Chart` takes `innerRadius`, `padAngle` and `cornerRadius`; the
 * centre label is a React Native view over the chart.
 */
import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Pie, PolarChart, usePolarPressState } from "victory-native";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { activityMinutes } from "../../../data/health/activity";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { itemAt } from "../../../utils/arrays";

export const meta = {
  id: "health/activity-split",
  title: "Activity split",
  summary:
    "Active minutes by activity as a donut with gaps and rounded corners; tap a slice to select it.",
  section: "health",
  chartType: "donut",
  apis: ["Pie", "PolarChart", "usePolarPressState"],
  features: ["selection"],
  themes: ["default", "apple", "material"],
  route: "/gallery/health/activity-split",
} as const satisfies GalleryMeta;

const totalMinutes = activityMinutes.reduce((sum, a) => sum + a.minutes, 0);

const formatMinutes = (minutes: number) =>
  `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;

export default function ActivitySplit() {
  const { colors, type, space, chart } = useChartTheme();
  const [selected, setSelected] = React.useState<number | null>(null);
  const press = usePolarPressState({ onSelectionChange: setSelected });

  const data = activityMinutes.map((activity, index) => ({
    ...activity,
    color: itemAt(chart.palette.categorical, index),
  }));
  const activity = selected == null ? undefined : data[selected];

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <View style={{ height: 280 }}>
          <PolarChart
            data={data}
            labelKey="activity"
            valueKey="minutes"
            colorKey="color"
            chartPressState={press.state}
            chartPressConfig={{ tap: true }}
          >
            <Pie.Chart innerRadius="62%" padAngle={2} cornerRadius={6}>
              {({ slice }) => (
                <Pie.Slice
                  opacity={
                    selected == null || selected === slice.index
                      ? 1
                      : chart.selection.dimOpacity
                  }
                />
              )}
            </Pie.Chart>
          </PolarChart>
          <View style={styles.centre}>
            <Text style={[type.caption, { color: colors.textMuted }]}>
              {activity ? activity.activity : "This week"}
            </Text>
            <Text
              testID="activity-split-callout"
              style={[type.display, { color: colors.text }]}
            >
              {formatMinutes(activity ? activity.minutes : totalMinutes)}
            </Text>
            {activity ? (
              <Text style={[type.caption, { color: colors.textMuted }]}>
                {`${Math.round((activity.minutes / totalMinutes) * 100)}%`}
              </Text>
            ) : null}
          </View>
        </View>
        <View style={[styles.legend, { gap: space.m }]}>
          {data.map((item) => (
            <View
              key={item.activity}
              style={[styles.legendItem, { gap: space.xs }]}
            >
              <View style={[styles.swatch, { backgroundColor: item.color }]} />
              <Text style={[type.caption, { color: colors.textMuted }]}>
                {item.activity}
              </Text>
            </View>
          ))}
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}

const styles = StyleSheet.create({
  centre: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none",
  },
  legend: { flexDirection: "row", flexWrap: "wrap" },
  legendItem: { flexDirection: "row", alignItems: "center" },
  swatch: { width: 10, height: 10, borderRadius: 5 },
});
