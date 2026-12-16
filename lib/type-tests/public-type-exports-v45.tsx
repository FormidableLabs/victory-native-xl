import * as React from "react";
import {
  CartesianChart,
  PolarChart,
  type AxisScaleType,
  type CartesianChartProps,
  type ChartPressState,
  type ChartPressX,
  type ChartPressStateInit,
  type ChartTransformState,
  type FrameConfig,
  type PolarChartProps,
  type ViewportMoveOptions,
  type XAxisConfig,
  type YAxisConfig,
  useChartPressState,
  useChartTransformState,
} from "victory-native";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
const assertType = <T extends true>(_value?: T) => {};

type Datum = { day: number; high: number; low: number };
const data: Datum[] = [{ day: 0, high: 2, low: 1 }];

// Configs built outside JSX, typed by their public names.
const xAxis: XAxisConfig<Datum, "day"> = { tickCount: 4 };
const yAxis: YAxisConfig<Datum, "high" | "low">[] = [{ axisSide: "right" }];
const frame: FrameConfig = { lineWidth: 1 };
const yScale: AxisScaleType = "log";
const move: ViewportMoveOptions = { animate: { duration: 150 } };
void move;

// A wrapper component takes the chart's props by name.
type WrapperProps = Pick<
  CartesianChartProps<Datum, "day", "high" | "low">,
  "data" | "xKey" | "yKeys" | "xAxis" | "children"
>;
export function ChartWrapper({ data, xKey, yKeys, children }: WrapperProps) {
  return (
    <CartesianChart data={data} xKey={xKey} yKeys={yKeys} xAxis={xAxis}>
      {children}
    </CartesianChart>
  );
}

// A generic wrapper hook names the press-state init constraint.
const usePress = <Init extends ChartPressStateInit>(init: Init) =>
  useChartPressState(init).state;

// A hand-built transform state names its type.
const useTransform = (): ChartTransformState => useChartTransformState().state;

type Slice = { label: string; value: number; color: string };
const pieProps: PolarChartProps<Slice, "label", "value", "color"> = {
  data: [{ label: "a", value: 1, color: "red" }],
  labelKey: "label",
  valueKey: "value",
  colorKey: "color",
};

export function PublicTypeExportsV45Fixture() {
  const state = usePress({ x: 0, y: { high: 0, low: 0 } });
  const transformState = useTransform();
  return (
    <>
      <CartesianChart
        chartPressState={state}
        transformState={transformState}
        data={data}
        xKey="day"
        yKeys={["high", "low"]}
        xAxis={xAxis}
        yAxis={yAxis.map((axis) => ({ ...axis, scale: yScale }))}
        frame={frame}
      >
        {() => null}
      </CartesianChart>
      <PolarChart {...pieProps} />
      <ChartWrapper data={data} xKey="day" yKeys={["high"]}>
        {() => null}
      </ChartWrapper>
    </>
  );
}

// A press init written `as const` still type-checks as a chart press state.
const INIT_STATE = { x: 0, y: { high: 0 } } as const;
export function AsConstPressInitFixture() {
  const { state } = useChartPressState(INIT_STATE);
  // The single literal widens to exactly `number`, and a string to `string`.
  assertType<Equal<typeof state.x.value.value, number>>();
  const named = useChartPressState({ x: "a", y: { high: 0 } } as const);
  assertType<Equal<typeof named.state.x.value.value, string>>();
  return (
    <CartesianChart
      chartPressState={state}
      data={data}
      xKey="day"
      yKeys={["high"]}
    >
      {() => null}
    </CartesianChart>
  );
}

// A union of literals on x is kept, so union-typed category data still gets a
// typed press state.
type Day = "mon" | "tue";
const dayData: { day: Day; high: number }[] = [{ day: "mon", high: 1 }];
export function LiteralUnionPressInitFixture() {
  const { state } = useChartPressState<{ x: Day; y: { high: number } }>({
    x: "mon",
    y: { high: 0 },
  });
  const inferred = useChartPressState({ x: "mon" as Day, y: { high: 0 } });
  assertType<Equal<typeof state.x.value.value, Day>>();
  assertType<Equal<typeof inferred.state.x.value.value, Day>>();
  return (
    <>
      <CartesianChart
        chartPressState={state}
        data={dayData}
        xKey="day"
        yKeys={["high"]}
      >
        {() => null}
      </CartesianChart>
      <CartesianChart
        chartPressState={inferred.state}
        data={dayData}
        xKey="day"
        yKeys={["high"]}
      >
        {() => null}
      </CartesianChart>
    </>
  );
}

// A generic wrapper can name its return type with the init it was given, as
// in 44.x, or with the widened x.
export function usePressFor<I extends ChartPressStateInit>(
  init: I,
): ChartPressState<I> {
  return useChartPressState(init).state;
}
export function usePressForWidened<I extends ChartPressStateInit>(
  init: I,
): ChartPressState<{ x: ChartPressX<I["x"]>; y: I["y"] }> {
  const { state } = useChartPressState(init);
  resetPressX(state, init);
  return state;
}

// A branded or template-literal x keeps its type; only a unit literal widens.
type RowId = string & { __brand: "row" };
type Px = `${number}px`;
export function BrandedPressXFixture() {
  const { state } = useChartPressState<{ x: RowId; y: { high: number } }>({
    x: "a" as RowId,
    y: { high: 0 },
  });
  assertType<Equal<typeof state.x.value.value, RowId>>();
  return state.x.value.value;
}
export function TemplatePressXFixture() {
  const { state } = useChartPressState<{ x: Px; y: { a: number } }>({
    x: "1px",
    y: { a: 0 },
  });
  assertType<Equal<typeof state.x.value.value, Px>>();
  return state.x.value.value;
}

// A press state type written by hand keeps its x; only the hook widens.
type HandX = ChartPressState<{ x: 0; y: { a: number } }>["x"]["value"]["value"];
assertType<Equal<HandX, 0>>();
export function HandNamedPressFixture() {
  // @ts-expect-error The hook's state has x: number; the name says 0.
  const named: ChartPressState<typeof INIT_STATE> =
    useChartPressState(INIT_STATE).state;
  return named;
}

// Generic code writes and reads an `I["x"]` value, as in 44.x.
export function resetPressX<I extends ChartPressStateInit>(
  state: ChartPressState<I>,
  init: I,
) {
  state.x.value.value = init.x;
}
export function readPressX<I extends ChartPressStateInit>(
  state: ChartPressState<I>,
): I["x"] {
  return state.x.value.value;
}
