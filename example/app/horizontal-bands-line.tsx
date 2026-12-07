import * as React from "react";
import {
  CartesianChart,
  Line,
  useChartPressState,
  type Scale,
} from "victory-native";
import { Circle, Shader, useFont } from "react-native-skia";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  useDerivedValue,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useEffect } from "react";
import { useDarkMode } from "react-native-dark";
import inter from "../assets/inter-medium.ttf";
import { appColors } from "../consts/colors";
import { InfoCard } from "../components/InfoCard";
import { AnimatedText } from "../components/AnimatedText";
import { Text } from "../components/Text";
import { descriptionForRoute } from "../consts/routes";
import { createRandom } from "../data/seeded";
import { makeRuntimeEffect } from "../utils/makeRuntimeEffect";

const random = createRandom(116);

interface HorizontalBandsShaderProps {
  yScale: Scale;
  thresholds: [number, [number, number, number]][];
}

function HorizontalBandsShader({
  yScale,
  thresholds,
}: HorizontalBandsShaderProps) {
  const reversedThresholds = thresholds.toReversed();
  const thresholdsYValues = reversedThresholds.map(([value]) => yScale(value));
  const thresholdsColors = reversedThresholds
    .map(([_, col]) => col)
    .reduce<number[]>((acc, cur) => {
      return [...acc, ...cur];
    }, []);

  const horizontalBandsShader = React.useMemo(() => {
    const bandsLength = thresholdsYValues.length;

    return makeRuntimeEffect(`
      uniform float thresholdsYValues[${bandsLength}];
      uniform vec3 thresholdsColors[${bandsLength}];

      vec4 main(vec2 xy) {

        for (int i=0; i<${bandsLength}; i++) {
          if (xy.y < thresholdsYValues[i]) {
            return vec4(thresholdsColors[i], 1);
          }
        }

        return vec4(0,0,0,1);
      }
    `);
  }, [thresholdsYValues.length]);

  return (
    <Shader
      source={horizontalBandsShader}
      uniforms={{
        thresholdsYValues,
        thresholdsColors,
      }}
    />
  );
}

export default function OrdinalDataScreen(props: { segment: string }) {
  const description = descriptionForRoute(props.segment);
  const font = useFont(inter, 12);
  const { state } = useChartPressState({ x: "Nothing", y: { high: 0 } });
  const activeX = state.x.value;
  const day = useDerivedValue(() => activeX.value || "");
  const isDark = useDarkMode();

  return (
    <SafeAreaView style={styles.safeView}>
      <View style={styles.chart}>
        <CartesianChart
          data={DATA}
          xKey="day"
          domainPadding={40}
          padding={{ top: 25, left: 10, right: 10, bottom: 10 }}
          yKeys={["high"]}
          axisOptions={{
            font,
            formatXLabel: (i) => i || "",
            formatYLabel: (i) => `${i}°`,
            tickCount: { x: 7, y: 10 },
            lineColor: isDark ? "#71717a" : "#d4d4d8",
            labelColor: isDark ? appColors.text.dark : appColors.text.light,
          }}
          chartPressState={state}
        >
          {({ points, yScale }) => {
            return (
              <>
                <Line
                  points={points.high}
                  color={appColors.tint}
                  strokeWidth={5}
                  strokeCap="round"
                  strokeJoin="round"
                >
                  <HorizontalBandsShader
                    thresholds={[
                      [0, hexColorToNumArray("#33C4F8")],
                      [50, hexColorToNumArray("#5FC452")],
                      [55, hexColorToNumArray("#F0D446")],
                      [60, hexColorToNumArray("#F49A47")],
                      [65, hexColorToNumArray("#F75F48")],
                    ]}
                    yScale={yScale}
                  />
                </Line>

                {points.high.map(({ x, y }) => (
                  <AnimatedCircle
                    key={`circle-${x}-${y}`}
                    x={x}
                    y={y ?? 0}
                    radius={state.x.position.value === x ? 12 : 0}
                    color={"#f00"}
                  />
                ))}
              </>
            );
          }}
        </CartesianChart>
      </View>
      <View style={styles.selectionContainer}>
        <AnimatedText defaultValue="" style={styles.animatedText} text={day} />
        <Text style={{ fontSize: 18 }}> is selected.</Text>
      </View>
      <ScrollView
        style={styles.optionsScrollView}
        contentContainerStyle={styles.options}
      >
        <InfoCard>{description}</InfoCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const AnimatedCircle = ({
  x,
  y,
  radius,
  color,
}: {
  x: number;
  y: number;
  radius: number;
  color: string;
}) => {
  const animatedRadius = useSharedValue(0);
  useEffect(() => {
    animatedRadius.value = withSpring(radius);
  }, [animatedRadius, radius]);
  return <Circle r={animatedRadius} cx={x} cy={y} color={color} style="fill" />;
};

const DATA = [
  { day: "Mon", high: 40 + 30 * random() },
  { day: "Tue", high: 40 + 30 * random() },
  { day: "Wed", high: 40 + 30 * random() },
  { day: "Thu", high: 40 + 30 * random() },
  { day: "Fri", high: 40 + 30 * random() },
  { day: "Sat", high: 40 + 30 * random() },
  { day: "Sun", high: 40 + 30 * random() },
];

const styles = StyleSheet.create({
  safeView: {
    flex: 1,
    backgroundColor: appColors.viewBackground.light,
    $dark: {
      backgroundColor: appColors.viewBackground.dark,
    },
  },
  chart: {
    flex: 1,
  },
  selectionContainer: {
    flexDirection: "row",
    padding: 10,
    justifyContent: "center",
  },
  animatedText: {
    fontSize: 18,
    color: appColors.text.light,
    $dark: {
      color: appColors.text.dark,
    },
  },
  optionsScrollView: {
    flex: 1,
    backgroundColor: appColors.cardBackground.light,
    $dark: {
      backgroundColor: appColors.cardBackground.dark,
    },
  },
  options: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    alignItems: "flex-start",
    justifyContent: "flex-start",
  },
});

function hexColorToNumArray(hexCol: string): [number, number, number] {
  const [r, g, b] = [
    hexCol.slice(1, 3),
    hexCol.slice(3, 5),
    hexCol.slice(5, 7),
  ];
  return [hexToInt(r) / 255, hexToInt(g) / 255, hexToInt(b) / 255];
}

function hexToInt(hex: string) {
  return parseInt(hex, 16);
}
