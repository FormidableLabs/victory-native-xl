import { useColorScheme, View } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, Line } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { month: "Jan", temperature: 3, humidity: 84 },
  { month: "Feb", temperature: 4, humidity: 80 },
  { month: "Mar", temperature: 7, humidity: 74 },
  { month: "Apr", temperature: 11, humidity: 68 },
  { month: "May", temperature: 15, humidity: 66 },
  { month: "Jun", temperature: 18, humidity: 65 },
  { month: "Jul", temperature: 21, humidity: 64 },
  { month: "Aug", temperature: 20, humidity: 67 },
  { month: "Sep", temperature: 17, humidity: 72 },
  { month: "Oct", temperature: 12, humidity: 78 },
  { month: "Nov", temperature: 7, humidity: 83 },
  { month: "Dec", temperature: 4, humidity: 86 },
];

const formatDegrees = (value: number) => `${value}°`;
const formatPercent = (value: number) => `${value}%`;

/**
 * Temperature and humidity, two y axes
 *
 * Two lines by month: orange temperature in degrees on the left axis, and blue
 * humidity in percent on the right axis. Temperature peaks in July while
 * humidity dips.
 */
export default function CartesianDualYAxis() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const lineColor = dark ? "#ffffff26" : "#00000026";

  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        data={DATA}
        xKey="month"
        yKeys={["temperature", "humidity"]}
        domainPadding={{ top: 12, bottom: 8 }}
        xAxis={{
          font,
          labelColor: dark ? "#d4d4d8" : "#3f3f46",
          lineColor,
        }}
        yAxis={[
          {
            yKeys: ["temperature"],
            font,
            formatYLabel: formatDegrees,
            labelColor: dark ? "#d97706" : "#b45309",
            lineColor,
          },
          {
            yKeys: ["humidity"],
            font,
            axisSide: "right",
            formatYLabel: formatPercent,
            labelColor: dark ? "#0a84ff" : "#0066cc",
            lineWidth: 0,
          },
        ]}
      >
        {({ points }) => (
          <>
            <Line points={points.temperature} color="#d97706" strokeWidth={3} />
            <Line points={points.humidity} color="#0a84ff" strokeWidth={3} />
          </>
        )}
      </CartesianChart>
    </View>
  );
}
