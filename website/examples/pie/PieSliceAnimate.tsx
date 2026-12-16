import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { Pie, PolarChart } from "victory-native";

const QUARTER_NAMES = ["Q1", "Q2", "Q3"] as const;

type Quarter = (typeof QUARTER_NAMES)[number];

type RegionShare = { region: string; revenue: number; color: string };

const QUARTERS: Record<Quarter, RegionShare[]> = {
  Q1: [
    { region: "Americas", revenue: 420, color: "#0a84ff" },
    { region: "Europe", revenue: 310, color: "#24a148" },
    { region: "Asia", revenue: 190, color: "#d97706" },
  ],
  Q2: [
    { region: "Americas", revenue: 380, color: "#0a84ff" },
    { region: "Europe", revenue: 350, color: "#24a148" },
    { region: "Asia", revenue: 260, color: "#d97706" },
  ],
  Q3: [
    { region: "Americas", revenue: 360, color: "#0a84ff" },
    { region: "Europe", revenue: 330, color: "#24a148" },
    { region: "Asia", revenue: 300, color: "#d97706" },
    { region: "Africa", revenue: 120, color: "#bf5af2" },
  ],
};

/**
 * Regional revenue donut by quarter
 *
 * A donut of revenue by region: Americas, Europe and Asia, and Africa in Q3.
 * Chips pick the quarter and the slices animate to the new shares, starting
 * from the top.
 */
export default function PieSliceAnimate() {
  const [quarter, setQuarter] = useState<Quarter>("Q1");
  const dark = useColorScheme() === "dark";

  return (
    <View style={{ height: 300, gap: 12 }}>
      <View
        role="radiogroup"
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
      >
        {QUARTER_NAMES.map((name) => {
          const selected = name === quarter;
          return (
            <Pressable
              key={name}
              role="radio"
              aria-checked={selected}
              onPress={() => setQuarter(name)}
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
                {name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={{ flex: 1 }}>
        <PolarChart
          data={QUARTERS[quarter]}
          labelKey="region"
          valueKey="revenue"
          colorKey="color"
        >
          <Pie.Chart innerRadius="50%" startAngle={-90}>
            {() => <Pie.Slice animate={{ type: "timing", duration: 500 }} />}
          </Pie.Chart>
        </PolarChart>
      </View>
    </View>
  );
}
