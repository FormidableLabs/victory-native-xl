import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFont } from "react-native-skia";
import { CartesianChart, Line, Scatter } from "victory-native";
import { InfoCard } from "example/components/InfoCard";
import { Text } from "example/components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";

const DATA = [
  { x: 1732924800000, y: 115907.5 },
  { x: 1735603200000, y: 116531.42 },
  { x: 1738281600000, y: 126870.02 },
] as const;

const TICK_VALUES = DATA.map((datum) => datum.x);

const ZERO_DATA = DATA.map((datum) => ({
  ...datum,
  y: 0,
}));

const ORDINAL_DATA = [
  { x: "Alpha", y: 115907.5 },
  { x: "Long\nMiddle\nLabel", y: 116531.42 },
  { x: "Omega", y: 126870.02 },
];

const formatDateLabel = (value: number) => {
  if (!value) return "";
  const date = new Date(value);
  return `${date.toLocaleString("default", { month: "short" })} ${date.getDate()}`;
};

const formatDateMultilineLabel = (value: number) => {
  if (!value) return "";
  const date = new Date(value);
  return `${date.toLocaleString("default", { month: "short" })}\n${date.getDate()}`;
};

const formatThousands = (value: number, multiline: boolean) =>
  Math.abs(value) < 1000
    ? String(value)
    : `${Math.round(value / 1000)}${multiline ? "\n" : ""}k`;

export default function AxisDebugScreen() {
  const font = useFont(inter, 12);

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Axis debug fixture for x-axis edge labels. The first and last labels
          should stay visible without domainPadding shifting the plotted line.
        </InfoCard>

        <Text style={styles.heading}>Issue #492 Repro</Text>
        <AxisCase font={font} />

        <Text style={styles.heading}>Right Y Axis</Text>
        <AxisCase font={font} yAxisSide="right" />

        <Text style={styles.heading}>Hidden Y Labels</Text>
        <AxisCase font={font} hideYLabels />

        <Text style={styles.heading}>Hidden X Labels</Text>
        <AxisCase font={font} hideXLabels />

        <Text style={styles.heading}>Large X Label Offset</Text>
        <AxisCase font={font} xLabelOffset={12} />

        <Text style={styles.heading}>Rotated Labels</Text>
        <AxisCase font={font} labelRotate={35} />

        <Text style={styles.heading}>Rotated Zero Values</Text>
        <AxisCase
          font={font}
          data={ZERO_DATA}
          domain={{ y: [0, 10] }}
          labelRotate={35}
        />

        <Text style={styles.heading}>Top Axis</Text>
        <AxisCase font={font} axisSide="top" />

        <Text style={styles.heading}>Multiline Labels</Text>
        <AxisCase font={font} multilineLabels />

        <Text style={styles.heading}>No X Ticks</Text>
        <AxisCase font={font} labelRotate={35} tickValues={[]} />

        <Text style={styles.heading}>Zero Tick Count With Values</Text>
        <AxisCase font={font} labelRotate={35} tickCount={0} />

        <Text style={styles.heading}>Dense Tick Values</Text>
        <AxisCase
          font={font}
          tickCount={3}
          tickValues={[
            DATA[0].x,
            DATA[0].x + 7 * 24 * 60 * 60 * 1000,
            DATA[0].x + 14 * 24 * 60 * 60 * 1000,
            DATA[1].x,
            DATA[2].x,
          ]}
        />

        <Text style={styles.heading}>Ordinal Tick Count</Text>
        <OrdinalAxisCase font={font} />
      </ScrollView>
    </SafeAreaView>
  );
}

function OrdinalAxisCase({ font }: { font: ReturnType<typeof useFont> }) {
  return (
    <View style={styles.chartFrame}>
      <CartesianChart
        data={ORDINAL_DATA}
        xKey="x"
        yKeys={["y"]}
        padding={{ bottom: 24, top: 24 }}
        xAxis={{
          font,
          tickCount: 2,
          formatXLabel: (value) => String(value),
        }}
        yAxis={[
          {
            font,
            tickCount: 3,
            formatYLabel: (value) => `${Math.round(Number(value) / 1000)}k`,
          },
        ]}
      >
        {({ points }) => (
          <>
            <Line points={points.y} color="#2563eb" strokeWidth={3} />
            <Scatter points={points.y} color="#a78bfa" radius={4} />
          </>
        )}
      </CartesianChart>
    </View>
  );
}

function AxisCase({
  font,
  data = DATA,
  axisSide = "bottom",
  yAxisSide = "left",
  labelRotate = 0,
  tickValues = TICK_VALUES,
  tickCount = tickValues.length,
  multilineLabels = false,
  hideXLabels = false,
  hideYLabels = false,
  xLabelOffset = 2,
  domain,
}: {
  font: ReturnType<typeof useFont>;
  data?: readonly { x: number; y: number }[];
  axisSide?: "top" | "bottom";
  yAxisSide?: "left" | "right";
  labelRotate?: number;
  tickValues?: number[];
  tickCount?: number;
  multilineLabels?: boolean;
  hideXLabels?: boolean;
  hideYLabels?: boolean;
  xLabelOffset?: number;
  domain?: { y?: [number] | [number, number] };
}) {
  return (
    <View style={styles.chartFrame}>
      <CartesianChart
        data={data}
        xKey="x"
        yKeys={["y"]}
        domain={domain}
        padding={{ bottom: 24, top: 24 }}
        xAxis={{
          font,
          axisSide,
          labelRotate,
          labelOffset: xLabelOffset,
          tickCount,
          tickValues,
          formatXLabel: hideXLabels
            ? () => ""
            : multilineLabels
              ? formatDateMultilineLabel
              : formatDateLabel,
        }}
        yAxis={[
          {
            font,
            axisSide: yAxisSide,
            tickCount: 3,
            formatYLabel: (value) =>
              hideYLabels
                ? ""
                : formatThousands(Number(value), multilineLabels),
          },
        ]}
      >
        {({ points }) => (
          <>
            <Line points={points.y} color="#2563eb" strokeWidth={3} />
            <Scatter points={points.y} color="#a78bfa" radius={4} />
          </>
        )}
      </CartesianChart>
    </View>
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
    padding: 20,
    gap: 18,
  },
  heading: {
    fontSize: 24,
    fontWeight: "700",
  },
  chartFrame: {
    height: 260,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#a78bfa",
  },
});
