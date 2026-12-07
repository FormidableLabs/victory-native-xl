import { View } from "react-native";
import { Group, Path } from "react-native-skia";
import {
  CartesianChart,
  useStackedAreaPaths,
  type PointsArray,
} from "victory-native";

// Electricity supply over a day, in gigawatts.
const DATA = Array.from({ length: 25 }, (_, hour) => ({
  hour,
  wind: 6 + 2 * Math.cos(hour / 4),
  gas: 9 + 3 * Math.sin((hour - 12) / 4),
  solar: Math.max(0, 9 * Math.sin(((hour - 6) / 12) * Math.PI)),
}));

const COLORS = ["#159ab0", "#bf5af2", "#d97706"];

function OutlinedLayers({ points, y0 }: { points: PointsArray[]; y0: number }) {
  const paths = useStackedAreaPaths({
    pointsArray: points,
    colors: COLORS,
    y0,
    curveType: "monotoneX",
  });

  // Each layer's path, drawn twice: a light fill and an outline.
  return (
    <>
      {paths.map(({ key, path, color }) => (
        <Group key={key}>
          <Path path={path} style="fill" color={color} opacity={0.3} />
          <Path path={path} style="stroke" strokeWidth={2} color={color} />
        </Group>
      ))}
    </>
  );
}

/**
 * Electricity supply as outlined layers
 *
 * Electricity supply over a day as stacked wind, gas and solar layers. Each
 * layer has a light fill and a solid outline in its own color.
 */
export default function StackedAreaPathsOutline() {
  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        data={DATA}
        xKey="hour"
        yKeys={["wind", "gas", "solar"]}
        domain={{ y: [0, 35] }}
      >
        {({ points, chartBounds }) => (
          <OutlinedLayers
            points={[points.wind, points.gas, points.solar]}
            y0={chartBounds.bottom}
          />
        )}
      </CartesianChart>
    </View>
  );
}
