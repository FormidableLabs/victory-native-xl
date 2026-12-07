/**
 * Slices sweep: a week's active minutes as a donut whose slices sweep in
 * from the top. Replay sweeps them again.
 *
 * Chart: donut. APIs: Pie, PolarChart.
 *
 * - A `Pie.Slice` with `animate` that mounts at a new index grows in from
 *   the start angle. The chart first renders no slices (`useReplay`),
 *   then all of them, so every slice grows in together.
 */
import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Pie, PolarChart } from "victory-native";
import {
  GalleryButton,
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { useReplay } from "../../../components/gallery/useReplay";
import { activityMinutes } from "../../../data/health/activity";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { itemAt } from "../../../utils/arrays";

export const meta = {
  id: "animation/slices-sweep",
  title: "Slices sweep",
  summary:
    "A donut whose slices sweep in from the top with Pie.Slice animate; replay to sweep again.",
  section: "animation",
  chartType: "donut",
  apis: ["Pie", "PolarChart"],
  features: ["animate"],
  themes: ["default", "apple", "material"],
  route: "/gallery/animation/slices-sweep",
} as const satisfies GalleryMeta;

const SWEEP = { type: "timing", duration: 900 } as const;
const totalMinutes = activityMinutes.reduce((sum, a) => sum + a.minutes, 0);

export default function SlicesSweep() {
  const { colors, type, chart } = useChartTheme();
  const { ready, replay, probe } = useReplay();

  const data = ready
    ? activityMinutes.map((activity, index) => ({
        ...activity,
        color: itemAt(chart.palette.categorical, index),
      }))
    : [];

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <View style={{ height: 280 }} testID="slices-sweep-chart">
          <PolarChart
            data={data}
            labelKey="activity"
            valueKey="minutes"
            colorKey="color"
          >
            <Pie.Chart
              innerRadius="62%"
              padAngle={2}
              cornerRadius={6}
              startAngle={270}
            >
              {() => <Pie.Slice animate={SWEEP} />}
            </Pie.Chart>
            {probe()}
          </PolarChart>
          <View style={styles.centre} pointerEvents="none">
            <Text style={[type.caption, { color: colors.textMuted }]}>
              This week
            </Text>
            <Text style={[type.display, { color: colors.text }]}>
              {`${Math.floor(totalMinutes / 60)}h ${String(
                totalMinutes % 60,
              ).padStart(2, "0")}m`}
            </Text>
          </View>
        </View>
        <GalleryButton
          label="Replay"
          onPress={replay}
          testID="slices-sweep-replay"
        />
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
  },
});
