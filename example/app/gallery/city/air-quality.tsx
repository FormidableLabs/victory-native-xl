/**
 * Air quality: today's air quality index at one monitoring station as a
 * half-ring gauge. A thin rim shows the index's colour bands; the ring
 * inside fills to the value. Pick a station; the fill animates to its
 * value.
 *
 * Chart: gauge. APIs: Pie, PolarChart.
 * - `Pie.Chart startAngle={180} circleSweepDegrees={180}` draws the top
 *   half of a ring.
 * - Two polar charts share one frame: the band rim, and the value as one
 *   slice plus a grey remainder. The value chart's `size` is smaller, so
 *   it sits inside the rim. `Pie.Slice animate` moves the slice edge when
 *   the value changes.
 * - The ring's centre is the middle of the frame, so the frame is twice
 *   the gauge's height and its parent clips the empty half.
 * - The band colours follow the US AQI scale, not the theme palette,
 *   because the colours carry the meaning.
 */
import * as React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Pie, PolarChart } from "victory-native";
import {
  GalleryCard,
  GalleryScreen,
  GallerySegmented,
} from "../../../components/gallery/GalleryScreen";
import { AQI_BANDS, AQI_MAX, aqiStations } from "../../../data/city/traffic";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { findItem, firstItem, lastItem } from "../../../utils/arrays";

export const meta = {
  id: "city/air-quality",
  title: "Air quality",
  summary:
    "Today's air quality index as a half-ring gauge over its colour bands; pick a station.",
  section: "city",
  chartType: "gauge",
  apis: ["Pie", "PolarChart"],
  features: ["animate"],
  themes: ["default", "apple", "material"],
  route: "/gallery/city/air-quality",
} as const satisfies GalleryMeta;

const BAND_COLORS: Record<(typeof AQI_BANDS)[number]["label"], string> = {
  Good: "#3fa34d",
  Moderate: "#e0b81c",
  "Unhealthy for sensitive groups": "#f08a24",
  Unhealthy: "#d93b3b",
  "Very unhealthy": "#8f3f97",
};
const MOVE = { type: "timing", duration: 600 } as const;

const track = AQI_BANDS.map((band, index) => ({
  label: band.label,
  value: band.max - (AQI_BANDS[index - 1]?.max ?? 0),
  color: BAND_COLORS[band.label],
}));

/** The band that holds `aqi`; values past the scale take the last band. */
const bandOf = (aqi: number) =>
  AQI_BANDS.find((band) => aqi <= band.max) ?? lastItem(AQI_BANDS);

const STATIONS = aqiStations.map((s) => ({
  id: s.station.toLowerCase(),
  label: s.station,
}));

export default function AirQuality() {
  const { colors, type, chart } = useChartTheme();
  const [stationId, setStationId] = React.useState(firstItem(STATIONS).id);
  const [width, setWidth] = React.useState(0);
  const station = findItem(
    aqiStations,
    (s) => s.station.toLowerCase() === stationId,
  );
  const band = bandOf(station.aqi);
  const value = [
    {
      label: "AQI",
      value: Math.min(station.aqi, AQI_MAX),
      color: BAND_COLORS[band.label],
    },
    {
      label: "Rest",
      value: Math.max(0, AQI_MAX - station.aqi),
      color: chart.grid.color,
    },
  ];
  const size = Math.min(width, GAUGE_HEIGHT * 2);

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <GallerySegmented
          options={STATIONS}
          selected={stationId}
          onSelect={setStationId}
          testID="air-quality-station"
        />
        <View
          style={styles.window}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        >
          {size > 0 ? (
            <>
              <View style={styles.full}>
                <PolarChart
                  data={track}
                  labelKey="label"
                  valueKey="value"
                  colorKey="color"
                >
                  <Pie.Chart
                    size={size}
                    innerRadius={size / 2 - RIM}
                    startAngle={180}
                    circleSweepDegrees={180}
                    padAngle={1}
                  />
                </PolarChart>
              </View>
              <View style={styles.full}>
                <PolarChart
                  data={value}
                  labelKey="label"
                  valueKey="value"
                  colorKey="color"
                >
                  <Pie.Chart
                    size={size - 2 * (RIM + GAP)}
                    innerRadius="68%"
                    startAngle={180}
                    circleSweepDegrees={180}
                  >
                    {() => <Pie.Slice animate={MOVE} />}
                  </Pie.Chart>
                </PolarChart>
              </View>
            </>
          ) : null}
          <View style={styles.centre} pointerEvents="none">
            <Text
              testID="air-quality-callout"
              style={[type.display, { color: colors.text }]}
            >
              {station.aqi}
            </Text>
            <Text style={[type.caption, { color: colors.textMuted }]}>
              {band.label}
            </Text>
          </View>
        </View>
        <View style={[styles.scale, { width: size, alignSelf: "center" }]}>
          <Text style={[type.caption, { color: colors.textMuted }]}>0</Text>
          <Text style={[type.caption, { color: colors.textMuted }]}>
            {AQI_MAX}
          </Text>
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}

/** Width of the band rim and the gap inside it, in px. */
const RIM = 6;
const GAP = 6;
const GAUGE_HEIGHT = 170;

const styles = StyleSheet.create({
  window: { height: GAUGE_HEIGHT, overflow: "hidden" },
  full: {
    position: "absolute",
    top: 0,
    right: 0,
    left: 0,
    height: GAUGE_HEIGHT * 2,
  },
  centre: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
  },
  scale: { flexDirection: "row", justifyContent: "space-between" },
});
