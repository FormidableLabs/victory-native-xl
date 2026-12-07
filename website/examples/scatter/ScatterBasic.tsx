import { View } from "react-native";
import { CartesianChart, Scatter } from "victory-native";

// Twenty runs: distance in km against pace in minutes per km.
const RUNS = Array.from({ length: 20 }, (_, index) => {
  const distance = 3 + ((index * 7) % 19);
  return {
    distance,
    pace: 4.6 + distance * 0.05 + 0.4 * Math.sin(index * 1.3),
  };
});

/**
 * Run pace against distance
 *
 * Twenty runs as green dots, with distance in kilometres on x and pace in
 * minutes per kilometre on y. Pace slows as distance grows.
 */
export default function ScatterBasic() {
  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        data={RUNS}
        xKey="distance"
        yKeys={["pace"]}
        domainPadding={16}
      >
        {({ points }) => (
          <Scatter points={points.pace} radius={6} color="#24a148" />
        )}
      </CartesianChart>
    </View>
  );
}
