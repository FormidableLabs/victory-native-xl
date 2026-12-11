import { View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, HorizontalBarGroup } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { region: "North", product: 72, services: 44 },
  { region: "West", product: 58, services: 62 },
  { region: "South", product: 41, services: 38 },
  { region: "East", product: 67, services: 51 },
];

/**
 * Regional sales as horizontal grouped bars
 *
 * Product and services sales for four regions as pairs of horizontal bars, in
 * blue and orange. Product leads in North, South and East. Services leads in
 * West.
 */
export default function HorizontalBarGroupBasic() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };

  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        orientation="horizontal"
        data={DATA}
        xKey="region"
        yKeys={["product", "services"]}
        categoryLayout="band"
        domain={{ x: [0, 80] }}
        xAxis={{ ...axis, tickCount: 5 }}
        yAxis={[{ ...axis, tickCount: DATA.length, lineWidth: 0 }]}
      >
        {({ points, chartBounds }) => (
          <HorizontalBarGroup
            chartBounds={chartBounds}
            betweenGroupPadding={0.3}
            withinGroupPadding={0.15}
            roundedCorners={{ topRight: 4, bottomRight: 4 }}
          >
            <HorizontalBarGroup.Bar points={points.product} color="#0a84ff" />
            <HorizontalBarGroup.Bar points={points.services} color="#d97706" />
          </HorizontalBarGroup>
        )}
      </CartesianChart>
    </View>
  );
}
