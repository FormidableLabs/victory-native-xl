import { View } from "react-native";
import { LinearGradient, vec } from "react-native-skia";
import { Pie, PolarChart, type PieSliceData } from "victory-native";

const DATA = [
  { label: "Housing", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#24a148" },
  { label: "Transport", value: 220, color: "#d97706" },
  { label: "Leisure", value: 310, color: "#bf5af2" },
  { label: "Savings", value: 600, color: "#159ab0" },
];

// The middle of the slice's outer edge. Angles are degrees from 3 o'clock.
function outerMiddle(slice: PieSliceData) {
  const angle = ((slice.startAngle + slice.endAngle) / 2) * (Math.PI / 180);
  return vec(
    slice.center.x + slice.radius * Math.cos(angle),
    slice.center.y + slice.radius * Math.sin(angle),
  );
}

/**
 * Spending pie with slice gradients
 *
 * A pie of five spending categories, Housing the largest. Each slice fades
 * from a pale center to its full color at the outer edge.
 */
export default function PieSliceGradient() {
  return (
    <View style={{ height: 300 }}>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
      >
        <Pie.Chart>
          {({ slice }) => (
            <Pie.Slice>
              <LinearGradient
                start={slice.center}
                end={outerMiddle(slice)}
                colors={[`${slice.color}40`, slice.color]}
              />
            </Pie.Slice>
          )}
        </Pie.Chart>
      </PolarChart>
    </View>
  );
}
