import { View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import { CartesianChart, HorizontalBar } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { channel: "Search", visits: 42 },
  { channel: "Direct", visits: 31 },
  { channel: "Social", visits: 18 },
  { channel: "Email", visits: 12 },
  { channel: "Referral", visits: 7 },
];

/**
 * Traffic sources as horizontal bars
 *
 * Share of visits by channel as green horizontal bars with percent labels.
 * Search is largest at 42 and referral is smallest at 7.
 */
export default function HorizontalBarBasic() {
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const text = dark ? "#d4d4d8" : "#3f3f46";
  const axis = {
    font,
    labelColor: text,
    lineColor: dark ? "#ffffff26" : "#00000026",
  };

  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        orientation="horizontal"
        data={DATA}
        xKey="channel"
        yKeys={["visits"]}
        categoryLayout="band"
        domain={{ x: [0, 50] }}
        xAxis={{ ...axis, tickCount: 6 }}
        yAxis={[{ ...axis, tickCount: DATA.length, lineWidth: 0 }]}
      >
        {({ points, chartBounds }) => (
          <HorizontalBar
            points={points.visits}
            chartBounds={chartBounds}
            innerPadding={0.35}
            color="#24a148"
            roundedCorners={{ topRight: 6, bottomRight: 6 }}
            labels={{
              position: "right",
              font,
              color: text,
              formatLabel: (value) => `${value}%`,
            }}
          />
        )}
      </CartesianChart>
    </View>
  );
}
