import { View } from "react-native";
import { Area, CartesianChart } from "victory-native";

const DATA = [
  { month: "Jan", rainfall: 78 },
  { month: "Feb", rainfall: 64 },
  { month: "Mar", rainfall: 70 },
  { month: "Apr", rainfall: 52 },
  { month: "May", rainfall: 48 },
  { month: "Jun", rainfall: 34 },
  { month: "Jul", rainfall: 22 },
  { month: "Aug", rainfall: 28 },
  { month: "Sep", rainfall: 46 },
  { month: "Oct", rainfall: 82 },
  { month: "Nov", rainfall: 96 },
  { month: "Dec", rainfall: 88 },
];

/**
 * Monthly rainfall as an area
 *
 * Monthly rainfall for twelve months as a smooth blue area. It falls from
 * January to a low in July, then rises to a peak in November.
 */
export default function AreaBasic() {
  return (
    <View style={{ height: 300 }}>
      <CartesianChart data={DATA} xKey="month" yKeys={["rainfall"]}>
        {({ points, chartBounds }) => (
          <Area
            points={points.rainfall}
            y0={chartBounds.bottom}
            color="#159ab0"
            curveType="natural"
            animate={{ type: "timing", duration: 300 }}
          />
        )}
      </CartesianChart>
    </View>
  );
}
