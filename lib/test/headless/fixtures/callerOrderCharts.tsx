import React from "react";
import type { SkFont } from "react-native-skia";
import {
  Bar,
  type BarLabelContext,
  BarGroup,
  Candlestick,
  type CandlestickOptionsContext,
  CartesianChart,
  type CartesianChartRef,
  type ChartPressState,
  type ChartScale,
  StackedBar,
  type StackedBarOptionsContext,
  useChartPressState,
} from "victory-native";
import { MOUNTED_SIZE } from "./mountedCharts";

export type OrderRow = {
  x: number;
  o: number;
  h: number;
  l: number;
  c: number;
};
export type OrderState = ChartPressState<{
  x: number;
  y: { o: number; h: number; l: number; c: number };
}>;
export type OrderRef = React.RefObject<CartesianChartRef<
  OrderState | undefined
> | null>;

/** The contexts each mark's callback received, in call order. */
export type OrderRecord = {
  labels: BarLabelContext[];
  groupLabels?: BarLabelContext[];
  stacked: StackedBarOptionsContext[];
  candles: CandlestickOptionsContext[];
};

/**
 * A headless chart on numeric x with a press state from
 * `useChartPressState`. With `record`, it draws a labelled `Bar`, a
 * `StackedBar` and a `Candlestick` and records their callback contexts.
 */
export function OrderChart({
  rows,
  chartRef,
  initialSelectedIndex,
  onSelectionChange,
  onState,
  onScaleChange,
  chartPressConfig,
  record,
  font,
}: {
  rows: OrderRow[];
  chartRef?: OrderRef;
  initialSelectedIndex?: number;
  onSelectionChange?: (index: number | null) => void;
  onState: (state: OrderState) => void;
  onScaleChange?: (xScale: ChartScale) => void;
  chartPressConfig?: { tap?: boolean | { target?: "mark" } };
  record?: OrderRecord;
  font?: SkFont;
}) {
  const { state } = useChartPressState(
    { x: 0, y: { o: 0, h: 0, l: 0, c: 0 } },
    { initialSelectedIndex, onSelectionChange },
  );
  onState(state);
  return (
    <CartesianChart
      data={rows}
      xKey="x"
      yKeys={["o", "h", "l", "c"]}
      domain={{ y: [0, 6] }}
      explicitSize={MOUNTED_SIZE}
      headless
      chartPressState={state}
      chartPressConfig={chartPressConfig}
      ref={chartRef}
      onScaleChange={onScaleChange}
    >
      {({ points, chartBounds }) =>
        record ? (
          <>
            <Bar
              points={points.c}
              chartBounds={chartBounds}
              labels={{
                position: "top",
                font: font ?? null,
                formatLabel: (_value, context) => {
                  record.labels.push(context);
                  return "";
                },
              }}
            />
            {record.groupLabels ? (
              <BarGroup chartBounds={chartBounds} betweenGroupPadding={0.4}>
                {[points.o, points.c].map((series, i) => (
                  <BarGroup.Bar
                    key={i}
                    points={series}
                    labels={{
                      position: "top",
                      font: font ?? null,
                      formatLabel: (_value, context) => {
                        record.groupLabels!.push(context);
                        return "";
                      },
                    }}
                  />
                ))}
              </BarGroup>
            ) : null}
            <StackedBar
              points={[points.o, points.c]}
              chartBounds={chartBounds}
              barOptions={(context) => {
                record.stacked.push(context);
                return {};
              }}
            />
            <Candlestick
              openPoints={points.o}
              highPoints={points.h}
              lowPoints={points.l}
              closePoints={points.c}
              chartBounds={chartBounds}
              candleWidth={10}
              candleOptions={(context) => {
                record.candles.push(context);
                return {};
              }}
            />
          </>
        ) : null
      }
    </CartesianChart>
  );
}
