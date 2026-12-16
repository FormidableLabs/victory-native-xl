import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { useFont } from "react-native-skia";
import {
  Bar,
  BarGroup,
  CartesianChart,
  HorizontalBar,
  HorizontalBarGroup,
  HorizontalStackedBar,
  StackedBar,
} from "victory-native";
import inter from "../assets/inter-medium.ttf";

type Shape = "single" | "grouped" | "stacked";
type Orientation = "vertical" | "horizontal";

const SHAPES: Shape[] = ["single", "grouped", "stacked"];
const ORIENTATIONS: Orientation[] = ["vertical", "horizontal"];
const BLUE = "#0a84ff";
const ORANGE = "#d97706";

const DATA = [
  { quarter: "Q1", product: 52, services: 31 },
  { quarter: "Q2", product: 61, services: 38 },
  { quarter: "Q3", product: 58, services: 45 },
  { quarter: "Q4", product: 72, services: 50 },
];

function ChipRow<T extends string>({
  options,
  value,
  onChange,
}: {
  options: T[];
  value: T;
  onChange: (value: T) => void;
}) {
  const dark = useColorScheme() === "dark";
  return (
    <View
      role="radiogroup"
      style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
    >
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            role="radio"
            aria-checked={selected}
            onPress={() => onChange(option)}
            style={{
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 999,
              backgroundColor: selected
                ? dark
                  ? "#f3f4f7"
                  : "#0b1437"
                : dark
                  ? "#ffffff1a"
                  : "#0000000d",
            }}
          >
            <Text
              style={{
                color: selected
                  ? dark
                    ? "#0b1437"
                    : "#ffffff"
                  : dark
                    ? "#e4e4e7"
                    : "#27272a",
                fontSize: 13,
                fontWeight: "600",
              }}
            >
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Quarterly sales in six bar layouts
 *
 * Product and services sales for four quarters. Chips switch between single,
 * grouped and stacked bars, and between vertical and horizontal bars.
 */
export default function BarVariants() {
  const [shape, setShape] = useState<Shape>("grouped");
  const [orientation, setOrientation] = useState<Orientation>("vertical");
  const font = useFont(inter, 12);
  const dark = useColorScheme() === "dark";
  const axis = {
    font,
    labelColor: dark ? "#d4d4d8" : "#3f3f46",
    lineColor: dark ? "#ffffff26" : "#00000026",
  };
  const categoryAxis = { ...axis, tickCount: DATA.length, lineWidth: 0 };
  const horizontal = orientation === "horizontal";
  const valueDomain: [number, number] = [0, shape === "stacked" ? 140 : 80];

  return (
    <View style={{ height: 340, gap: 8 }}>
      <ChipRow options={SHAPES} value={shape} onChange={setShape} />
      <ChipRow
        options={ORIENTATIONS}
        value={orientation}
        onChange={setOrientation}
      />
      <View style={{ flex: 1, marginTop: 4 }}>
        <CartesianChart
          key={orientation}
          orientation={orientation}
          data={DATA}
          xKey="quarter"
          yKeys={["product", "services"]}
          categoryLayout="band"
          domain={horizontal ? { x: valueDomain } : { y: valueDomain }}
          xAxis={horizontal ? axis : categoryAxis}
          yAxis={[horizontal ? categoryAxis : axis]}
        >
          {({ points, chartBounds }) => {
            if (shape === "single") {
              const Single = horizontal ? HorizontalBar : Bar;
              return (
                <Single
                  points={points.product}
                  chartBounds={chartBounds}
                  innerPadding={0.4}
                  color={BLUE}
                />
              );
            }
            if (shape === "stacked") {
              const Stacked = horizontal ? HorizontalStackedBar : StackedBar;
              return (
                <Stacked
                  points={[points.product, points.services]}
                  chartBounds={chartBounds}
                  innerPadding={0.4}
                  colors={[BLUE, ORANGE]}
                />
              );
            }
            return horizontal ? (
              <HorizontalBarGroup
                chartBounds={chartBounds}
                betweenGroupPadding={0.3}
                withinGroupPadding={0.1}
              >
                <HorizontalBarGroup.Bar points={points.product} color={BLUE} />
                <HorizontalBarGroup.Bar
                  points={points.services}
                  color={ORANGE}
                />
              </HorizontalBarGroup>
            ) : (
              <BarGroup
                chartBounds={chartBounds}
                betweenGroupPadding={0.3}
                withinGroupPadding={0.1}
              >
                <BarGroup.Bar points={points.product} color={BLUE} />
                <BarGroup.Bar points={points.services} color={ORANGE} />
              </BarGroup>
            );
          }}
        </CartesianChart>
      </View>
    </View>
  );
}
