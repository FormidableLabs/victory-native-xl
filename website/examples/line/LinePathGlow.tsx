import { View } from "react-native";
import { BlurMask, LinearGradient, Path, vec } from "react-native-skia";
import {
  CartesianChart,
  useLinePath,
  type ChartBounds,
  type PointsArray,
} from "victory-native";

const DATA = Array.from({ length: 30 }, (_, day) => ({
  day,
  visitors: 420 + 160 * Math.sin(day / 4) + 60 * Math.sin(day / 1.6),
}));

const COLORS = ["#5e5ce6", "#bf5af2", "#ff375f"];

function GlowLine({
  points,
  chartBounds,
}: {
  points: PointsArray;
  chartBounds: ChartBounds;
}) {
  // One path, drawn twice: a blurred glow under a sharp line.
  const { path } = useLinePath(points, { curveType: "monotoneX" });
  const start = vec(chartBounds.left, 0);
  const end = vec(chartBounds.right, 0);

  return (
    <>
      <Path path={path} style="stroke" strokeWidth={10} opacity={0.6}>
        <LinearGradient start={start} end={end} colors={COLORS} />
        <BlurMask blur={8} style="normal" />
      </Path>
      <Path path={path} style="stroke" strokeWidth={3} strokeCap="round">
        <LinearGradient start={start} end={end} colors={COLORS} />
      </Path>
    </>
  );
}

/**
 * Daily visitors as a glowing line
 *
 * Daily visitors over 30 days as a smooth line with a blurred glow. The color
 * runs from blue through purple to pink along the line.
 */
export default function LinePathGlow() {
  return (
    <View style={{ height: 300 }}>
      <CartesianChart data={DATA} xKey="day" yKeys={["visitors"]} padding={12}>
        {({ points, chartBounds }) => (
          <GlowLine points={points.visitors} chartBounds={chartBounds} />
        )}
      </CartesianChart>
    </View>
  );
}
