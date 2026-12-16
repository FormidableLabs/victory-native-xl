import { View } from "react-native";
import { CartesianChart, Line } from "victory-native";

const DATA = Array.from({ length: 24 }, (_, hour) => ({
  hour,
  temperature: 14 + 6 * Math.sin((hour - 9) / 3.8),
}));

/**
 * Hourly temperature as a line
 *
 * Temperature over 24 hours as a single blue line. It falls overnight, rises to
 * an afternoon peak and falls again.
 */
export default function LineBasic() {
  return (
    <View style={{ height: 300 }}>
      <CartesianChart data={DATA} xKey="hour" yKeys={["temperature"]}>
        {({ points }) => (
          <Line
            points={points.temperature}
            color="#0a84ff"
            strokeWidth={3}
            animate={{ type: "timing", duration: 300 }}
          />
        )}
      </CartesianChart>
    </View>
  );
}
