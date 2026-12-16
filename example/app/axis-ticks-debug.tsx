import * as React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Group,
  RoundedRect,
  Text as SkiaText,
  useFont,
  type SkFont,
} from "react-native-skia";
import {
  CartesianChart,
  Line,
  useChartTransformState,
  type AxisLabelRenderer,
  type ChartBounds,
} from "victory-native";
import { Button } from "example/components/Button";
import { InfoCard } from "example/components/InfoCard";
import { Text } from "example/components/Text";
import { appColors } from "../consts/colors";
import inter from "../assets/inter-medium.ttf";

const DATA = Array.from({ length: 8 }, (_, index) => ({
  x: index,
  revenue: 20 + ((index * 37) % 60),
  users: 1000 + ((index * 1373) % 4000),
}));

const REVENUE_COLOR = "#0f766e";
const USERS_COLOR = "#7c3aed";
const TICK_COLOR = "#111827";

const TICK_POSITIONS = ["outset", "inset", "cross"] as const;
const LABEL_POSITIONS = ["outset", "inset"] as const;
const X_SIDES = ["bottom", "top"] as const;
const GRID_OPTIONS = ["grid", "no grid"] as const;
const ROTATIONS = ["0", "45"] as const;
const PAN_PADDINGS = ["16", "0"] as const;
const Y_VIEWPORTS = ["off", "30-60"] as const;

const PAN_DATA = Array.from({ length: 24 }, (_, index) => ({
  x: index,
  y: 40 + 30 * Math.sin(index / 3) + ((index * 17) % 11),
}));

// Two series whose y labels differ in width; `labelWidth` lines up the plots.
const ALIGN_DATA = DATA.map(({ x, revenue, users }) => ({
  x,
  short: revenue,
  long: users * 1000,
}));
const ALIGN_LABEL_WIDTH = 96;

const formatEdge = (bounds: ChartBounds | null) =>
  bounds ? bounds.left.toFixed(1) : "–";

function OptionRow<T extends string>({
  label,
  values,
  value,
  onChange,
  testID,
}: {
  label: string;
  values: readonly T[];
  value: T;
  onChange: (value: T) => void;
  testID: string;
}) {
  return (
    <View style={styles.optionRow}>
      <Text style={styles.optionLabel}>{label}</Text>
      {values.map((option) => (
        <Button
          key={option}
          testID={`${testID}-${option.replace(" ", "-")}`}
          title={option}
          onPress={() => onChange(option)}
          style={option === value ? styles.activeButton : undefined}
        />
      ))}
    </View>
  );
}

// Draws every label it is given, whatever `canFitContent` says, so the chart
// alone decides when a label hides.
const createBadgeLabelRenderer = (
  font: SkFont | null,
): AxisLabelRenderer<number> => ({
  measure: ({ text }) => ({ width: text.length * 7 + 16, height: 20 }),
  render: ({ text, x, y, width, height, color }) => (
    <Group>
      <RoundedRect
        x={x}
        y={y}
        width={width}
        height={height}
        r={5}
        color="#ccfbf1"
      />
      {font ? (
        <SkiaText text={text} font={font} color={color} x={x + 8} y={y + 14} />
      ) : null}
    </Group>
  ),
});

export default function AxisTicksDebugScreen() {
  const font = useFont(inter, 12);
  const { state: panState } = useChartTransformState();
  const { state: tickPanState } = useChartTransformState();
  const [tickPosition, setTickPosition] =
    React.useState<(typeof TICK_POSITIONS)[number]>("outset");
  const [labelPosition, setLabelPosition] =
    React.useState<(typeof LABEL_POSITIONS)[number]>("outset");
  const [xSide, setXSide] = React.useState<(typeof X_SIDES)[number]>("bottom");
  const [grid, setGrid] = React.useState<(typeof GRID_OPTIONS)[number]>("grid");
  const [rotation, setRotation] =
    React.useState<(typeof ROTATIONS)[number]>("0");
  const [alignLabels, setAlignLabels] = React.useState(true);
  const [panPadding, setPanPadding] =
    React.useState<(typeof PAN_PADDINGS)[number]>("16");
  const [placementSide, setPlacementSide] =
    React.useState<(typeof X_SIDES)[number]>("top");
  const [placementLabels, setPlacementLabels] =
    React.useState<(typeof LABEL_POSITIONS)[number]>("outset");
  const [placementViewport, setPlacementViewport] =
    React.useState<(typeof Y_VIEWPORTS)[number]>("30-60");
  const [placementRotation, setPlacementRotation] =
    React.useState<(typeof ROTATIONS)[number]>("0");
  const [boundsA, setBoundsA] = React.useState<ChartBounds | null>(null);
  const [boundsB, setBoundsB] = React.useState<ChartBounds | null>(null);
  const gridProps = grid === "grid" ? {} : { lineWidth: 0 };
  const aligned =
    boundsA && boundsB ? Math.abs(boundsA.left - boundsB.left) < 0.5 : false;

  return (
    <SafeAreaView style={styles.safeView}>
      <ScrollView contentContainerStyle={styles.content}>
        <InfoCard>
          Debug fixture for axis layout: several y axes on one side, tick marks
          and fixed label columns.
        </InfoCard>

        <Text style={styles.heading}>Two Left Y Axes</Text>
        <View style={styles.chartFrame}>
          <CartesianChart
            data={DATA}
            xKey="x"
            yKeys={["revenue", "users"]}
            padding={{ top: 12, bottom: 12, right: 12 }}
            xAxis={{ font, tickCount: 8 }}
            yAxis={[
              {
                yKeys: ["revenue"],
                font,
                tickCount: 4,
                tickLength: 5,
                tickColor: REVENUE_COLOR,
                labelColor: REVENUE_COLOR,
                formatYLabel: (value) => `$${Math.round(value)}`,
                title: { text: "Revenue", font, color: REVENUE_COLOR },
              },
              {
                yKeys: ["users"],
                font,
                tickCount: 4,
                tickLength: 5,
                tickColor: USERS_COLOR,
                labelColor: USERS_COLOR,
                formatYLabel: (value) => `${Math.round(value)} u`,
                title: { text: "Users", font, color: USERS_COLOR },
              },
            ]}
          >
            {({ points }) => (
              <>
                <Line
                  points={points.revenue}
                  color={REVENUE_COLOR}
                  strokeWidth={2}
                />
                <Line
                  points={points.users}
                  color={USERS_COLOR}
                  strokeWidth={2}
                />
              </>
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>Custom Y Labels Under Pan</Text>
        {/* With no domain padding the end ticks sit on the plot edges, so
            their badges cross the edges and still show at rest. */}
        <OptionRow
          label="Domain padding"
          values={PAN_PADDINGS}
          value={panPadding}
          onChange={setPanPadding}
          testID="custom-y-padding"
        />
        <View style={styles.chartFrame} testID="custom-y-labels-pan-chart">
          <CartesianChart
            data={DATA}
            xKey="x"
            yKeys={["revenue", "users"]}
            padding={{ top: 12, bottom: 12 }}
            domainPadding={{
              top: Number(panPadding),
              bottom: Number(panPadding),
            }}
            transformState={panState}
            transformConfig={{
              pan: { enabled: true, dimensions: "y" },
              pinch: { enabled: false },
            }}
            xAxis={{ font, tickCount: 8 }}
            yAxis={[
              {
                yKeys: ["revenue"],
                font,
                tickCount: 4,
                labelColor: REVENUE_COLOR,
                formatYLabel: (value) => `$${Math.round(value)}`,
                labelRenderer: createBadgeLabelRenderer(font),
              },
              {
                yKeys: ["users"],
                axisSide: "right",
                font,
                tickCount: 4,
                labelColor: USERS_COLOR,
                formatYLabel: (value) => `${Math.round(value)} u`,
              },
            ]}
          >
            {({ points }) => (
              <>
                <Line
                  points={points.revenue}
                  color={REVENUE_COLOR}
                  strokeWidth={2}
                />
                <Line
                  points={points.users}
                  color={USERS_COLOR}
                  strokeWidth={2}
                />
              </>
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>Tick Marks</Text>
        <OptionRow
          label="Ticks"
          values={TICK_POSITIONS}
          value={tickPosition}
          onChange={setTickPosition}
          testID="tick-position"
        />
        <OptionRow
          label="Labels"
          values={LABEL_POSITIONS}
          value={labelPosition}
          onChange={setLabelPosition}
          testID="tick-label-position"
        />
        <OptionRow
          label="X side"
          values={X_SIDES}
          value={xSide}
          onChange={setXSide}
          testID="tick-x-side"
        />
        <OptionRow
          label="Grid"
          values={GRID_OPTIONS}
          value={grid}
          onChange={setGrid}
          testID="tick-grid"
        />
        <OptionRow
          label="X rotate"
          values={ROTATIONS}
          value={rotation}
          onChange={setRotation}
          testID="tick-rotate"
        />
        <View style={styles.chartFrame} testID="tick-marks-chart">
          <CartesianChart
            data={DATA}
            xKey="x"
            yKeys={["revenue", "users"]}
            padding={{ top: 12, bottom: 12 }}
            xAxis={{
              font,
              tickCount: 8,
              axisSide: xSide,
              labelPosition,
              labelRotate: Number(rotation),
              formatXLabel: (value) => `Wk ${value}`,
              tickLength: 8,
              tickPosition,
              tickColor: TICK_COLOR,
              ...gridProps,
            }}
            yAxis={[
              {
                yKeys: ["revenue"],
                font,
                tickCount: 4,
                labelPosition,
                labelColor: REVENUE_COLOR,
                formatYLabel: (value) => `$${Math.round(value)}`,
                tickLength: 8,
                tickPosition,
                tickWidth: 2,
                tickColor: REVENUE_COLOR,
                ...gridProps,
              },
              {
                yKeys: ["users"],
                axisSide: "right",
                font,
                tickCount: 4,
                labelPosition,
                labelColor: USERS_COLOR,
                formatYLabel: (value) => `${Math.round(value)} u`,
                tickLength: 8,
                tickPosition,
                tickWidth: 2,
                tickColor: USERS_COLOR,
                ...gridProps,
              },
            ]}
          >
            {({ points }) => (
              <>
                <Line
                  points={points.revenue}
                  color={REVENUE_COLOR}
                  strokeWidth={2}
                />
                <Line
                  points={points.users}
                  color={USERS_COLOR}
                  strokeWidth={2}
                />
              </>
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>X Label Placement</Text>
        <InfoCard>
          The x labels, tick marks and title sit on the plot edge, with a y
          viewport narrower than the data too, and rotated labels clear the
          title.
        </InfoCard>
        <OptionRow
          label="X side"
          values={X_SIDES}
          value={placementSide}
          onChange={setPlacementSide}
          testID="placement-x-side"
        />
        <OptionRow
          label="Labels"
          values={LABEL_POSITIONS}
          value={placementLabels}
          onChange={setPlacementLabels}
          testID="placement-labels"
        />
        <OptionRow
          label="Y viewport"
          values={Y_VIEWPORTS}
          value={placementViewport}
          onChange={setPlacementViewport}
          testID="placement-viewport"
        />
        <OptionRow
          label="X rotate"
          values={ROTATIONS}
          value={placementRotation}
          onChange={setPlacementRotation}
          testID="placement-rotate"
        />
        <View style={styles.chartFrame} testID="x-placement-chart">
          <CartesianChart
            data={DATA}
            xKey="x"
            yKeys={["revenue"]}
            padding={{ top: 12, bottom: 12, right: 16 }}
            viewport={placementViewport === "off" ? undefined : { y: [30, 60] }}
            frame={{ lineColor: "#a78bfa", lineWidth: 1 }}
            xAxis={{
              font,
              tickCount: 8,
              axisSide: placementSide,
              labelPosition: placementLabels,
              labelRotate: Number(placementRotation),
              formatXLabel: (value) => `Week ${value}`,
              tickLength: 6,
              tickColor: TICK_COLOR,
              title: { text: "Week of the quarter", font },
            }}
            yAxis={[
              {
                font,
                tickCount: 4,
                formatYLabel: (value) => `$${Math.round(value)}`,
              },
            ]}
          >
            {({ points }) => (
              <Line
                points={points.revenue}
                color={REVENUE_COLOR}
                strokeWidth={2}
              />
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>Ticks Under Pan And Zoom</Text>
        <InfoCard>
          Pan or pinch: the ticks follow the labels and hide past the plot
          edges.
        </InfoCard>
        <View style={styles.chartFrame} testID="tick-pan-chart">
          <CartesianChart
            data={PAN_DATA}
            xKey="x"
            yKeys={["y"]}
            padding={{ top: 12, bottom: 12, right: 16 }}
            transformState={tickPanState}
            xAxis={{
              font,
              tickCount: 6,
              tickLength: 8,
              tickColor: TICK_COLOR,
              enableRescaling: true,
            }}
            yAxis={[
              {
                font,
                tickCount: 5,
                tickLength: 8,
                tickPosition: "cross",
                tickColor: TICK_COLOR,
                enableRescaling: true,
              },
            ]}
          >
            {({ points }) => (
              <Line points={points.y} color={REVENUE_COLOR} strokeWidth={2} />
            )}
          </CartesianChart>
        </View>

        <Text style={styles.heading}>Aligning Charts</Text>
        <InfoCard>
          Two charts whose y labels differ in width. With labelWidth both plots
          start at the same x.
        </InfoCard>
        <View style={styles.optionRow}>
          <Button
            testID="toggle-label-width"
            title={
              alignLabels
                ? `labelWidth: ${ALIGN_LABEL_WIDTH}`
                : "labelWidth: off"
            }
            onPress={() => setAlignLabels((value) => !value)}
          />
        </View>
        <Text testID="aligned-plot-left" style={styles.readout}>
          {`Plot left A: ${formatEdge(boundsA)} · B: ${formatEdge(boundsB)}`}
        </Text>
        <Text testID="aligned-status" style={styles.readout}>
          {`Aligned: ${aligned ? "yes" : "no"}`}
        </Text>
        <View style={styles.alignedFrame} testID="aligned-chart-a">
          <CartesianChart
            data={ALIGN_DATA}
            xKey="x"
            yKeys={["short"]}
            padding={{ top: 12, bottom: 12, right: 12 }}
            onChartBoundsChange={setBoundsA}
            xAxis={{ font, tickCount: 8, tickLength: 4 }}
            yAxis={[
              {
                font,
                tickCount: 3,
                tickLength: 4,
                formatYLabel: (value) => `$${Math.round(value)}`,
                labelWidth: alignLabels ? ALIGN_LABEL_WIDTH : undefined,
              },
            ]}
          >
            {({ points }) => (
              <Line
                points={points.short}
                color={REVENUE_COLOR}
                strokeWidth={2}
              />
            )}
          </CartesianChart>
        </View>
        <View style={styles.alignedFrame} testID="aligned-chart-b">
          <CartesianChart
            data={ALIGN_DATA}
            xKey="x"
            yKeys={["long"]}
            padding={{ top: 12, bottom: 12, right: 12 }}
            onChartBoundsChange={setBoundsB}
            xAxis={{ font, tickCount: 8, tickLength: 4 }}
            yAxis={[
              {
                font,
                tickCount: 3,
                tickLength: 4,
                formatYLabel: (value) =>
                  `${Math.round(value / 1000).toLocaleString("en-US")}k users`,
                labelWidth: alignLabels ? ALIGN_LABEL_WIDTH : undefined,
              },
            ]}
          >
            {({ points }) => (
              <Line points={points.long} color={USERS_COLOR} strokeWidth={2} />
            )}
          </CartesianChart>
        </View>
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
    padding: 20,
    gap: 18,
  },
  heading: {
    fontSize: 24,
    fontWeight: "700",
  },
  chartFrame: {
    height: 280,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#a78bfa",
  },
  alignedFrame: {
    height: 160,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#a78bfa",
  },
  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  optionLabel: {
    width: 64,
    fontWeight: "600",
  },
  activeButton: {
    borderColor: "#2563eb",
    borderWidth: 2,
  },
  readout: {
    fontSize: 15,
    fontVariant: ["tabular-nums"],
  },
});
