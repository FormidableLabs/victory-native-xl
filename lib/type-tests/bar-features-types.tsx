import * as React from "react";
import {
  Bar,
  BarGroup,
  CartesianChart,
  HorizontalBar,
  HorizontalBarGroup,
  StackedBar,
  useBarPath,
  useHorizontalBarPath,
  type ChartBounds,
  type PointsArray,
} from "victory-native";

// `baseline` is a number in value-axis data units, on the four bar marks and as
// the trailing argument of the two bar path hooks.

declare const points: PointsArray;
declare const chartBounds: ChartBounds;

const DATA = [
  { day: 1, sales: 10 },
  { day: 2, sales: -12 },
];

export function AcceptsBaseline() {
  return (
    <CartesianChart data={DATA} xKey="day" yKeys={["sales"]}>
      {({ points, chartBounds, yScale }) => (
        <>
          <Bar points={points.sales} chartBounds={chartBounds} baseline={5} />
          <Bar
            points={points.sales}
            chartBounds={chartBounds}
            baseline={yScale.invert(chartBounds.bottom)}
          />
          <BarGroup chartBounds={chartBounds} baseline={-3}>
            <BarGroup.Bar points={points.sales} />
            <BarGroup.Bar points={points.sales} />
          </BarGroup>
        </>
      )}
    </CartesianChart>
  );
}

export function AcceptsHorizontalBaseline() {
  return (
    <>
      <HorizontalBar points={points} chartBounds={chartBounds} baseline={2} />
      <HorizontalBarGroup chartBounds={chartBounds} baseline={2}>
        <HorizontalBarGroup.Bar points={points} />
      </HorizontalBarGroup>
    </>
  );
}

export function RejectsStringBaseline() {
  return (
    <>
      <Bar
        points={points}
        chartBounds={chartBounds}
        // @ts-expect-error The baseline is in data units, a number.
        baseline="0"
      />
      <HorizontalBar
        points={points}
        chartBounds={chartBounds}
        // @ts-expect-error The baseline is in data units, a number.
        baseline="0"
      />
      {/* @ts-expect-error The baseline is in data units, a number. */}
      <BarGroup chartBounds={chartBounds} baseline="0">
        <BarGroup.Bar points={points} />
        <BarGroup.Bar points={points} />
      </BarGroup>
    </>
  );
}

export function useBaselineHooks() {
  const vertical: { barWidth: number } = useBarPath(
    points,
    chartBounds,
    0.2,
    undefined,
    undefined,
    undefined,
    5,
  );
  const horizontal: { barWidth: number } = useHorizontalBarPath(
    points,
    chartBounds,
    0.2,
    undefined,
    undefined,
    undefined,
    5,
  );
  // @ts-expect-error The baseline is in data units, a number.
  useBarPath(points, chartBounds, 0.2, undefined, undefined, undefined, "0");
  return [vertical, horizontal];
}

// `lowerPoints` is a PointsArray on Bar and HorizontalBar.

export function AcceptsLowerPoints() {
  return (
    <>
      <Bar points={points} lowerPoints={points} chartBounds={chartBounds} />
      <HorizontalBar
        points={points}
        lowerPoints={points}
        chartBounds={chartBounds}
      />
    </>
  );
}

export function RejectsOtherLowerPoints() {
  return (
    <>
      <Bar
        points={points}
        chartBounds={chartBounds}
        // @ts-expect-error The lower ends are a PointsArray, not values.
        lowerPoints={[1, 2]}
      />
      <BarGroup chartBounds={chartBounds}>
        <BarGroup.Bar
          points={points}
          // @ts-expect-error Group bars take no lowerPoints in v45.
          lowerPoints={points}
        />
        <BarGroup.Bar points={points} />
      </BarGroup>
    </>
  );
}

// `minBarLength` is a number of pixels on the four bar marks, and not on
// stacked bars.

export function AcceptsMinBarLength() {
  return (
    <>
      <Bar points={points} chartBounds={chartBounds} minBarLength={4} />
      <HorizontalBar
        points={points}
        chartBounds={chartBounds}
        minBarLength={4}
      />
      <BarGroup chartBounds={chartBounds} minBarLength={4}>
        <BarGroup.Bar points={points} />
        <BarGroup.Bar points={points} />
      </BarGroup>
      <HorizontalBarGroup chartBounds={chartBounds} minBarLength={4}>
        <HorizontalBarGroup.Bar points={points} />
      </HorizontalBarGroup>
    </>
  );
}

export function RejectsOtherMinBarLengths() {
  return (
    <>
      <Bar
        points={points}
        chartBounds={chartBounds}
        // @ts-expect-error The minimum length is a number of pixels.
        minBarLength="4"
      />
      <StackedBar
        points={[points]}
        chartBounds={chartBounds}
        // @ts-expect-error Stacked bars take no minimum length in v45.
        minBarLength={4}
      />
    </>
  );
}

// `BarGroup.Bar` takes the same paint props as `HorizontalBarGroup.Bar`.

export function GroupBarsAcceptPaintProps() {
  return (
    <>
      <BarGroup chartBounds={chartBounds}>
        <BarGroup.Bar
          points={points}
          color="red"
          opacity={0.5}
          blendMode="multiply"
          antiAlias
        />
        <BarGroup.Bar points={points} opacity={0.5} />
      </BarGroup>
      <HorizontalBarGroup chartBounds={chartBounds}>
        <HorizontalBarGroup.Bar
          points={points}
          color="red"
          opacity={0.5}
          blendMode="multiply"
          antiAlias
        />
      </HorizontalBarGroup>
    </>
  );
}

// `BarGroup` takes the children `HorizontalBarGroup` takes: one `.Bar`, a
// conditional `.Bar`, or a mapped list.

export function GroupTakesAnyBarChildren({
  showSecond,
}: {
  showSecond: boolean;
}) {
  return (
    <>
      <BarGroup chartBounds={chartBounds}>
        <BarGroup.Bar points={points} />
      </BarGroup>
      <BarGroup chartBounds={chartBounds}>
        <BarGroup.Bar points={points} />
        {showSecond && <BarGroup.Bar points={points} />}
      </BarGroup>
      <BarGroup chartBounds={chartBounds}>
        {[points, points].map((series, i) => (
          <BarGroup.Bar key={i} points={series} />
        ))}
      </BarGroup>
    </>
  );
}
