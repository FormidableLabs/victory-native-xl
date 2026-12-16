import { View } from "react-native";
import { Path } from "react-native-skia";
import {
  Pie,
  PolarChart,
  useSlicePath,
  type PieSliceData,
} from "victory-native";

const DATA = [
  { label: "Housing", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#24a148" },
  { label: "Transport", value: 220, color: "#d97706" },
  { label: "Leisure", value: 310, color: "#bf5af2" },
  { label: "Savings", value: 600, color: "#159ab0" },
];

// How far each slice moves out from the center, in pixels.
const OFFSET = 8;

function ExplodedSlice({ slice }: { slice: PieSliceData }) {
  const path = useSlicePath({ slice });
  const angle = ((slice.startAngle + slice.endAngle) / 2) * (Math.PI / 180);

  return (
    <Path
      path={path}
      color={slice.color}
      transform={[
        { translateX: OFFSET * Math.cos(angle) },
        { translateY: OFFSET * Math.sin(angle) },
      ]}
    />
  );
}

/**
 * Spending pie with exploded slices
 *
 * A pie of five spending categories, Housing the largest, with each slice
 * shifted 8 pixels outward from the center.
 */
export default function PieUseSlicePath() {
  return (
    <View style={{ height: 300 }}>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
      >
        {/* Smaller than the canvas, so the moved slices still fit. */}
        <Pie.Chart size={270}>
          {({ slice }) => <ExplodedSlice slice={slice} />}
        </Pie.Chart>
      </PolarChart>
    </View>
  );
}
