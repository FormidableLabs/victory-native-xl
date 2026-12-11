import { View } from "react-native";
import { DashPathEffect, Path } from "react-native-skia";
import {
  Pie,
  PolarChart,
  useSliceAngularInsetPath,
  type PieSliceData,
} from "victory-native";

const DATA = [
  { label: "Housing", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#24a148" },
  { label: "Transport", value: 220, color: "#d97706" },
  { label: "Leisure", value: 310, color: "#bf5af2" },
  { label: "Savings", value: 600, color: "#159ab0" },
];

// Defined once: the hook rebuilds its path when this object changes.
const INSET = { angularStrokeColor: "#ffffff", angularStrokeWidth: 3 };

function DashedInset({ slice }: { slice: PieSliceData }) {
  const [path] = useSliceAngularInsetPath({ slice, angularInset: INSET });

  return (
    <Path
      path={path}
      style="stroke"
      color={INSET.angularStrokeColor}
      strokeWidth={INSET.angularStrokeWidth}
    >
      <DashPathEffect intervals={[6, 4]} />
    </Path>
  );
}

/**
 * Spending donut with dashed dividers
 *
 * A donut of five spending categories, Housing the largest. White dashed lines
 * divide the slices.
 */
export default function PieUseSliceAngularInsetPath() {
  return (
    <View style={{ height: 300 }}>
      <PolarChart
        data={DATA}
        labelKey="label"
        valueKey="value"
        colorKey="color"
      >
        <Pie.Chart innerRadius="45%">
          {({ slice }) => (
            <>
              <Pie.Slice />
              <DashedInset slice={slice} />
            </>
          )}
        </Pie.Chart>
      </PolarChart>
    </View>
  );
}
