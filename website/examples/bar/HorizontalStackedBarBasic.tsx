import { View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, HorizontalStackedBar } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { region: "North", product: 72, services: 44, support: 28 },
  { region: "West", product: 58, services: 62, support: 34 },
  { region: "South", product: 41, services: 38, support: 46 },
  { region: "East", product: 67, services: 52, support: 31 },
];

/**
 * Regional sales as horizontal stacked bars
 *
 * Product, services and support sales for four regions as horizontal stacked
 * bars in blue, purple and orange. Each bar shows the regional total.
 */
export default function HorizontalStackedBarBasic() {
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
        yKeys={["product", "services", "support"]}
        categoryLayout="band"
        domain={{ x: [0, 160] }}
        xAxis={{ ...axis, tickCount: 5 }}
        yAxis={[{ ...axis, tickCount: DATA.length, lineWidth: 0 }]}
      >
        {({ points, chartBounds }) => (
          <HorizontalStackedBar
            points={[points.product, points.services, points.support]}
            chartBounds={chartBounds}
            innerPadding={0.35}
            colors={["#0a84ff", "#bf5af2", "#d97706"]}
            barOptions={({ isEnd }) => ({
              roundedCorners: isEnd
                ? { topRight: 6, bottomRight: 6 }
                : undefined,
            })}
          />
        )}
      </CartesianChart>
    </View>
  );
}
