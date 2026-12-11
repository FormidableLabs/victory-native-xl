import { View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { BarGroup, CartesianChart } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { quarter: "Q1", hardware: 42, software: 31, services: 18 },
  { quarter: "Q2", hardware: 48, software: 37, services: 22 },
  { quarter: "Q3", hardware: 39, software: 44, services: 27 },
  { quarter: "Q4", hardware: 55, software: 49, services: 30 },
];

/**
 * Quarterly revenue as grouped bars
 *
 * Revenue for four quarters as groups of three bars: hardware in blue, software
 * in green and services in orange. All three grow over the year.
 */
export default function BarGroupBasic() {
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
        data={DATA}
        xKey="quarter"
        yKeys={["hardware", "software", "services"]}
        categoryLayout="band"
        domain={{ y: [0] }}
        xAxis={{ ...axis, tickCount: DATA.length, lineWidth: 0 }}
        yAxis={[axis]}
      >
        {({ points, chartBounds }) => (
          <BarGroup
            chartBounds={chartBounds}
            betweenGroupPadding={0.3}
            withinGroupPadding={0.1}
            roundedCorners={{ topLeft: 4, topRight: 4 }}
          >
            <BarGroup.Bar points={points.hardware} color="#0a84ff" />
            <BarGroup.Bar points={points.software} color="#24a148" />
            <BarGroup.Bar points={points.services} color="#d97706" />
          </BarGroup>
        )}
      </CartesianChart>
    </View>
  );
}
