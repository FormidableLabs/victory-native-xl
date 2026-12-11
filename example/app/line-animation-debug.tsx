import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFont } from "react-native-skia";
import { CartesianChart, Line } from "victory-native";
import { Button } from "../components/Button";
import { InfoCard } from "../components/InfoCard";
import { Text } from "../components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";
import { itemAt } from "../utils/arrays";

// Data sets from #511. The second one repeats its first point, which d3's
// monotoneX curve used to skip, so the paths could not be interpolated.
const DATA_SETS = [
  [
    { x: 0, y: 659 },
    { x: 0, y: 647 },
    { x: 2, y: 733 },
    { x: 7, y: 802 },
    { x: 8, y: 863 },
  ],
  [
    { x: 0, y: 647 },
    { x: 0, y: 647 },
    { x: 4, y: 733 },
    { x: 7, y: 82 },
    { x: 10, y: 863 },
  ],
];

const CURVE_TYPES = ["monotoneX", "natural"] as const;

export default function LineAnimationDebugScreen() {
  const font = useFont(inter, 12);
  const [dataSetIndex, setDataSetIndex] = React.useState(0);

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Debug fixture for animated line paths when a data change repeats a
          point (#511). Both curves should morph smoothly between the data sets;
          neither should jump halfway through.
        </InfoCard>

        <Button
          testID="line-animation-swap"
          title={`Show data set ${dataSetIndex === 0 ? "B" : "A"}`}
          onPress={() => setDataSetIndex((index) => 1 - index)}
        />
        <Text testID="line-animation-data-set">
          {`Data set ${dataSetIndex === 0 ? "A" : "B"}`}
        </Text>

        {CURVE_TYPES.map((curveType) => (
          <React.Fragment key={curveType}>
            <Text style={styles.heading}>{curveType}</Text>
            <View style={styles.chartFrame}>
              <CartesianChart
                data={itemAt(DATA_SETS, dataSetIndex)}
                xKey="x"
                yKeys={["y"]}
                domain={{ y: [0, 900] }}
                padding={{ left: 8, right: 16, top: 12, bottom: 12 }}
                xAxis={{ font, tickCount: 0 }}
                yAxis={[{ font, tickCount: 4 }]}
              >
                {({ points }) => (
                  <Line
                    points={points.y}
                    curveType={curveType}
                    color="#2563eb"
                    strokeWidth={3}
                    animate={{ type: "timing", duration: 1500 }}
                  />
                )}
              </CartesianChart>
            </View>
          </React.Fragment>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeView: {
    flex: 1,
    backgroundColor: appColors.viewBackground.light,
    $dark: {
      backgroundColor: appColors.viewBackground.dark,
    },
  },
  content: {
    padding: 16,
    gap: 14,
  },
  heading: {
    fontSize: 22,
    fontWeight: "700",
  },
  chartFrame: {
    height: 220,
  },
});
