/**
 * Shader fill: monthly rain as an area filled by a runtime shader, a
 * rising water level with a moving wave edge. Replay fills it again.
 *
 * Chart: area. APIs: Area, CartesianChart, Line.
 *
 * - The shader is a child of `Area`, so it paints only inside the area
 *   path. Its uniforms come from shared values: `level` rises past the top
 *   of the plot; `time` moves the wave and the light ripples while it
 *   rises. Both run on the UI thread and stop with the fill, so the canvas
 *   does not redraw at rest.
 * - The shader works in canvas pixels; `onChartBoundsChange` writes the
 *   plot's position and size to a shared value. Until then the level
 *   stays at 0.
 */
import * as React from "react";
import { View } from "react-native";
import {
  Easing,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { DashPathEffect, Shader, Skia, useFont } from "react-native-skia";
import { Area, CartesianChart, Line } from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryButton,
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { monthlyClimate } from "../../../data/weather/climate";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";
import { makeRuntimeEffect } from "../../../utils/makeRuntimeEffect";

export const meta = {
  id: "animation/shader",
  title: "Shader fill",
  summary:
    "Monthly rain as an area filled by an animated runtime shader: a rising water level; replay to fill again.",
  section: "animation",
  chartType: "area",
  apis: ["Area", "CartesianChart", "Line"],
  features: ["animate", "shader"],
  themes: ["default", "apple", "material"],
  route: "/gallery/animation/shader",
} as const satisfies GalleryMeta;

const water = makeRuntimeEffect(`
uniform float2 origin;
uniform float2 size;
uniform float time;
uniform float level;
uniform float4 deep;
uniform float4 shallow;

half4 main(float2 position) {
  float2 uv = (position - origin) / size;
  float wave = 0.018 * sin(uv.x * 17.0 + time * 2.2)
             + 0.010 * sin(uv.x * 37.0 - time * 3.1);
  float surface = 1.0 - level + wave;
  if (uv.y < surface) {
    return half4(0.0);
  }
  float depth = clamp((uv.y - surface) * 1.4, 0.0, 1.0);
  float4 color = mix(shallow, deep, depth);
  float ripple = 0.5 + 0.5 * sin(uv.x * 23.0 + 2.0 * sin(uv.y * 9.0 + time * 1.3) + time * 1.7);
  color.rgb += pow(ripple, 6.0) * 0.18;
  float foam = 1.0 - smoothstep(0.0, 0.012, uv.y - surface);
  color = mix(color, float4(1.0), foam * 0.6);
  color.rgb = clamp(color.rgb, 0.0, 1.0);
  return half4(color.rgb * color.a, color.a);
}
`);

const rgba = (hex: string, alpha: number) => [
  ...Skia.Color(hex).subarray(0, 3),
  alpha,
];

const FILL_MS = 2200;
// The wave keeps moving a little after the level stops, then rests.
const WAVE_MS = 2800;

export default function ShaderFill() {
  const { colors, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const bounds = useSharedValue({ x: 0, y: 0, w: 0, h: 0 });
  const [runs, setRuns] = React.useState(0);
  const level = useSharedValue(0);
  const time = useSharedValue(0);

  React.useEffect(() => {
    level.set(0);
    level.set(
      withTiming(1.06, { duration: FILL_MS, easing: Easing.out(Easing.cubic) }),
    );
    time.set(0);
    time.set(
      withTiming(WAVE_MS / 1000, {
        duration: WAVE_MS,
        easing: Easing.out(Easing.quad),
      }),
    );
  }, [runs, level, time]);

  const deep = rgba(colors.accent, 0.75);
  const shallow = rgba(colors.accent, 0.2);
  const uniforms = useDerivedValue(() => {
    const { x, y, w, h } = bounds.get();
    return {
      origin: [x, y],
      size: [Math.max(w, 1), Math.max(h, 1)],
      time: time.get(),
      level: w > 0 ? level.get() : 0,
      deep,
      shallow,
    };
  });

  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <View style={{ height: 260 }} testID="shader-chart">
          <CartesianChart
            data={monthlyClimate}
            xKey="label"
            yKeys={["precipitation"]}
            domain={{ y: [0] }}
            domainPadding={{ top: 16, left: 4, right: 4 }}
            padding={{ left: 0, right: 0, top: 4, bottom: 0 }}
            onChartBoundsChange={({ left, top, right, bottom }) =>
              bounds.set({ x: left, y: top, w: right - left, h: bottom - top })
            }
            xAxis={{
              font,
              formatXLabel: (label) => label.slice(0, 1),
              labelColor: chart.axis.labelColor,
              lineWidth: 0,
            }}
            yAxis={[
              {
                font,
                axisSide: "right",
                tickCount: 4,
                formatYLabel: (value) => `${Math.round(value ?? 0)} mm`,
                labelColor: chart.axis.labelColor,
                lineColor: chart.grid.color,
                lineWidth: chart.grid.width,
                linePathEffect: gridDash,
              },
            ]}
            frame={{ lineWidth: 0 }}
          >
            {({ points, chartBounds }) => (
              <>
                <Area
                  points={points.precipitation}
                  y0={chartBounds.bottom}
                  curveType="natural"
                >
                  <Shader source={water} uniforms={uniforms} />
                </Area>
                <Line
                  points={points.precipitation}
                  color={colors.accent}
                  strokeWidth={chart.mark.strokeWidth}
                  curveType="natural"
                />
              </>
            )}
          </CartesianChart>
        </View>
        <GalleryButton
          label="Replay"
          onPress={() => setRuns((count) => count + 1)}
          testID="shader-replay"
        />
      </GalleryCard>
    </GalleryScreen>
  );
}
