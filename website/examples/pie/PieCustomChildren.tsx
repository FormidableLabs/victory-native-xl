import { View, useColorScheme } from "react-native";
import { LinearGradient, useFont, vec } from "react-native-skia";
import { Pie, PolarChart, type PieSliceData } from "victory-native";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { label: "Solar", value: 34, color: "#d97706" },
  { label: "Wind", value: 28, color: "#159ab0" },
  { label: "Hydro", value: 22, color: "#0a84ff" },
  { label: "Gas", value: 16, color: "#bf5af2" },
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
 * Energy mix pie with labels and gradients
 *
 * A pie of four energy sources: Solar 34, Wind 28, Hydro 22 and Gas 16. Each
 * slice has its name inside, fades to its full color at the outer edge, and
 * has a gap on each side.
 */
export default function PieCustomChildren() {
  const font = useFont(inter, 14);
  const background = useColorScheme() === "dark" ? "#1f1f21" : "#ffffff";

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
            <>
              <Pie.Slice>
                <Pie.Label font={font} color="#0b1437" radiusOffset={0.65} />
                <LinearGradient
                  start={slice.center}
                  end={outerMiddle(slice)}
                  colors={[`${slice.color}66`, slice.color]}
                />
              </Pie.Slice>
              <Pie.SliceAngularInset
                angularInset={{
                  angularStrokeWidth: 4,
                  angularStrokeColor: background,
                }}
              />
            </>
          )}
        </Pie.Chart>
      </PolarChart>
    </View>
  );
}
