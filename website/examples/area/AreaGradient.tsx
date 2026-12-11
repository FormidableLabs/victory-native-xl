import { View } from "react-native";
import { LinearGradient, vec } from "react-native-skia";
import { Area, CartesianChart, Line } from "victory-native";

const DATA = Array.from({ length: 30 }, (_, day) => ({
  day,
  price: 120 + 14 * Math.sin(day / 5) + 5 * Math.sin(day / 1.7),
}));

/**
 * Daily price as a gradient area
 *
 * Daily price over 30 days as a blue line with a filled area below it. The fill
 * fades from blue at the top to clear at the bottom.
 */
export default function AreaGradient() {
  return (
    <View style={{ height: 300 }}>
      <CartesianChart data={DATA} xKey="day" yKeys={["price"]}>
        {({ points, chartBounds }) => (
          <>
            <Area
              points={points.price}
              y0={chartBounds.bottom}
              curveType="monotoneX"
            >
              <LinearGradient
                start={vec(0, chartBounds.top)}
                end={vec(0, chartBounds.bottom)}
                colors={["#0a84ffaa", "#0a84ff00"]}
              />
            </Area>
            <Line
              points={points.price}
              curveType="monotoneX"
              color="#0a84ff"
              strokeWidth={2}
            />
          </>
        )}
      </CartesianChart>
    </View>
  );
}
