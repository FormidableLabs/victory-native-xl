import { useState } from "react";
import { Pressable, Text, View, useColorScheme } from "react-native";
import { BarGroup, CartesianChart } from "victory-native";

const PADDINGS = [0, 0.25, 0.5];

const DATA = [
  { quarter: "Q1", hardware: 42, software: 31, services: 18 },
  { quarter: "Q2", hardware: 48, software: 37, services: 22 },
  { quarter: "Q3", hardware: 39, software: 44, services: 27 },
  { quarter: "Q4", hardware: 55, software: 49, services: 30 },
];

function ChipRow({
  name,
  value,
  onChange,
}: {
  name: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const dark = useColorScheme() === "dark";
  return (
    <View
      role="radiogroup"
      style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
    >
      {PADDINGS.map((padding) => {
        const selected = padding === value;
        return (
          <Pressable
            key={padding}
            role="radio"
            aria-checked={selected}
            onPress={() => onChange(padding)}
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
              {name} {padding}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Grouped bars with adjustable padding
 *
 * Quarterly hardware, software and services as groups of three bars. Chips
 * change the space between groups and the space within each group.
 */
export default function BarGroupPadding() {
  const [between, setBetween] = useState(0.25);
  const [within, setWithin] = useState(0.25);

  return (
    <View style={{ height: 340, gap: 8 }}>
      <ChipRow name="between" value={between} onChange={setBetween} />
      <ChipRow name="within" value={within} onChange={setWithin} />
      <View style={{ flex: 1, marginTop: 4 }}>
        <CartesianChart
          data={DATA}
          xKey="quarter"
          yKeys={["hardware", "software", "services"]}
          categoryLayout="band"
          domain={{ y: [0] }}
        >
          {({ points, chartBounds }) => (
            <BarGroup
              chartBounds={chartBounds}
              betweenGroupPadding={between}
              withinGroupPadding={within}
            >
              <BarGroup.Bar
                points={points.hardware}
                color="#0a84ff"
                animate={{ type: "timing", duration: 300 }}
              />
              <BarGroup.Bar
                points={points.software}
                color="#24a148"
                animate={{ type: "timing", duration: 300 }}
              />
              <BarGroup.Bar
                points={points.services}
                color="#d97706"
                animate={{ type: "timing", duration: 300 }}
              />
            </BarGroup>
          )}
        </CartesianChart>
      </View>
    </View>
  );
}
