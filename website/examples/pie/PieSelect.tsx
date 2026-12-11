import { useRef, useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import {
  Pie,
  PolarChart,
  usePolarPressState,
  type PolarChartRef,
} from "victory-native";

const DATA = [
  { label: "Rent", value: 1200, color: "#0a84ff" },
  { label: "Food", value: 450, color: "#d97706" },
  { label: "Travel", value: 300, color: "#24a148" },
  { label: "Other", value: 150, color: "#bf5af2" },
];

const TOTAL = DATA.reduce((sum, datum) => sum + datum.value, 0);

/**
 * Expenses donut with selection and total
 *
 * A donut of four expenses: Rent 1200, Food 450, Travel 300 and Other 150. The
 * other slices dim and the center shows the selected slice, or the total. Tap
 * a slice or a chip to select it; tap it again to clear.
 */
export default function PieSelect() {
  const [selected, setSelected] = useState<number | null>(null);
  const { state } = usePolarPressState({ onSelectionChange: setSelected });
  const chartRef = useRef<PolarChartRef>(null);
  const dark = useColorScheme() === "dark";
  const datum = selected == null ? undefined : DATA[selected];

  // The chips select from code, through the chart's actions.
  const toggle = (index: number) => {
    const actions = chartRef.current?.actions;
    if (index === selected) actions?.clearSelection(state);
    else actions?.select(state, index);
  };

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {DATA.map((item, index) => {
          const isSelected = index === selected;
          return (
            <Pressable
              key={item.label}
              role="checkbox"
              aria-checked={isSelected}
              onPress={() => toggle(index)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 999,
                backgroundColor: isSelected
                  ? item.color
                  : dark
                    ? "#ffffff1a"
                    : "#0000000d",
              }}
            >
              <Text
                style={{
                  // Dark text reads on every slice color.
                  color: isSelected ? "#0b1437" : dark ? "#e4e4e7" : "#27272a",
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <PolarChart
          ref={chartRef}
          data={DATA}
          labelKey="label"
          valueKey="value"
          colorKey="color"
          chartPressState={state}
          chartPressConfig={{ tap: true, selectOnRelease: true }}
        >
          <Pie.Chart innerRadius="62%" padAngle={2}>
            {({ slice }) => (
              <Pie.Slice
                opacity={selected == null || selected === slice.index ? 1 : 0.3}
              />
            )}
          </Pie.Chart>
        </PolarChart>
        <View
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <Text style={{ color: dark ? "#a1a1aa" : "#52525b", fontSize: 13 }}>
            {datum ? datum.label : "Total"}
          </Text>
          <Text
            style={{
              color: dark ? "#e4e4e7" : "#27272a",
              fontSize: 22,
              fontWeight: "600",
            }}
          >
            {`$${datum ? datum.value : TOTAL}`}
          </Text>
        </View>
      </View>
    </View>
  );
}
