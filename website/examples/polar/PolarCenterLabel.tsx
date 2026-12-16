import { View, useColorScheme } from "react-native";
import { Text, useFont, type SkFont } from "react-native-skia";
import { Pie, PolarChart, usePolarChartContext } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { label: "Housing", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#24a148" },
  { label: "Transport", value: 220, color: "#d97706" },
  { label: "Leisure", value: 310, color: "#bf5af2" },
  { label: "Savings", value: 600, color: "#159ab0" },
];

const TOTAL = DATA.reduce((sum, datum) => sum + datum.value, 0);

function CenterTotal({ font, color }: { font: SkFont | null; color: string }) {
  const { canvasSize } = usePolarChartContext();
  if (!font) return null;

  const text = `$${TOTAL.toLocaleString("en-US")}`;
  const width = font.measureText(text).width;
  return (
    <Text
      font={font}
      text={text}
      x={canvasSize.width / 2 - width / 2}
      y={canvasSize.height / 2 + 9}
      color={color}
    />
  );
}

/**
 * Spending donut with total
 *
 * A donut of five spending categories, Housing the largest, with the total of
 * $2,780 in the center.
 */
export default function PolarCenterLabel() {
  const font = useFont(inter, 26);
  const dark = useColorScheme() === "dark";

  return (
    <View style={{ height: 300 }}>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
      >
        <Pie.Chart innerRadius="60%" />
        <CenterTotal font={font} color={dark ? "#e4e4e7" : "#27272a"} />
      </PolarChart>
    </View>
  );
}
