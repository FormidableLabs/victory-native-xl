import { View } from "react-native";
import { DashPathEffect } from "react-native-skia";
import { AreaRange, CartesianChart, Line } from "victory-native";

// Weekly orders: actual up to week 12, then a forecast.
const DATA = Array.from({ length: 25 }, (_, week) => {
  const orders = 40 + week + 6 * Math.sin(week / 2);
  return {
    week,
    actual: week <= 12 ? orders : null,
    forecast: week >= 12 ? orders : null,
  };
});

// The forecast grows less certain each week after week 12.
const margin = (week: number) => 1 + 0.7 * (week - 12);

/**
 * Weekly orders with a forecast band
 *
 * Weekly orders as a solid line to week 12, then a dashed forecast line. A
 * shaded band around the forecast widens each week to show growing uncertainty.
 */
export default function AreaRangeErrorBand() {
  return (
    <View style={{ height: 300 }}>
      <CartesianChart
        data={DATA}
        xKey="week"
        yKeys={["actual", "forecast"]}
        // The band is not a y key, so give a y domain that holds it.
        domain={{ y: [30, 80] }}
      >
        {({ points, yScale }) => (
          <>
            <AreaRange
              // y is the upper bound and y0 the lower bound, in canvas
              // coordinates.
              points={points.forecast.map((point) => ({
                ...point,
                y:
                  point.yValue == null
                    ? null
                    : yScale(point.yValue + margin(Number(point.xValue))),
                y0:
                  point.yValue == null
                    ? null
                    : yScale(point.yValue - margin(Number(point.xValue))),
              }))}
              color="#bf5af2"
              opacity={0.25}
            />
            <Line points={points.actual} color="#bf5af2" strokeWidth={3} />
            <Line points={points.forecast} color="#bf5af2" strokeWidth={2}>
              <DashPathEffect intervals={[6, 6]} />
            </Line>
          </>
        )}
      </CartesianChart>
    </View>
  );
}
