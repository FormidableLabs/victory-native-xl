import * as React from "react";
import { type SkPath } from "react-native-skia";
import type { ChartBounds, PointsArray } from "../../../types";
import type { BarValueAxis } from "../../hooks/bars/useBarPathCore";
import { useBarGroupPathsCore } from "../../hooks/bars/useBarGroupPathsCore";
import { useMarkHitShapeRegistry } from "../../hooks/useMarkHitShapeRegistry";
import { useCartesianChartContext } from "../../contexts/CartesianChartContext";
import { useCartesianHitShapes } from "../../contexts/CartesianHitShapeContext";
import { getBarGroupHitShapes } from "../../utils/press/getMarkHitShapes";
import type { RoundedCorners } from "../../../utils/createRoundedRectPath";
import { useFunctionRef } from "../../../hooks/useFunctionRef";
import { isSameElements, useStableValue } from "../../../hooks/useStableValue";
import { getBarGroupOffset } from "../../utils/bars/getBarGroupOffset";
import { getBarGroupLabelPoints } from "../../utils/bars/getBarGroupLabelPoints";
import { BarGraphLabels, type BarLabelConfig } from "../BarGraphLabels";

/** The props `BarGroup` and `HorizontalBarGroup` share, but `children`. */
export type BarGroupBaseProps = {
  chartBounds: ChartBounds;
  betweenGroupPadding?: number;
  withinGroupPadding?: number;
  roundedCorners?: RoundedCorners;
  barWidth?: number;
  barCount?: number;
  /**
   * Where every bar starts along the value axis, in data units. Defaults
   * to 0. A baseline the value scale cannot place (0 on a log axis)
   * starts the bars at the plot edge on the domain-minimum side.
   */
  baseline?: number;
  /**
   * The shortest a bar is drawn, in pixels (default 0). A shorter bar,
   * including a zero, is drawn this long from its base toward its value's
   * side; a zero goes toward larger values. Null values draw nothing.
   */
  minBarLength?: number;
  onBarSizeChange?: (values: {
    barWidth: number;
    groupWidth: number;
    gapWidth: number;
  }) => void;
};

/** What the group reads from each child (`.Bar`). */
type BarGroupBarBaseProps = {
  points: PointsArray;
  labels?: BarLabelConfig;
};

const BarGroupPathContext = React.createContext<SkPath | undefined>(undefined);

/** The path of the group bar being rendered; `undefined` outside a group. */
export const useBarGroupPath = () => React.useContext(BarGroupPathContext);

/**
 * `BarGroup` (value axis `"y"`) or `HorizontalBarGroup` (value axis
 * `"x"`). Only children whose type is `barType` (the group's own `.Bar`)
 * are bars. A horizontal group outside a horizontal chart warns and draws
 * nothing.
 */
export function BarGroupCore<BarProps extends BarGroupBarBaseProps>({
  valueAxis,
  barType,
  betweenGroupPadding = 0.25,
  withinGroupPadding = 0.25,
  chartBounds,
  roundedCorners,
  children,
  onBarSizeChange,
  barWidth: customBarWidth,
  barCount,
  baseline,
  minBarLength,
}: BarGroupBaseProps & {
  valueAxis: BarValueAxis;
  barType: React.ComponentType<BarProps>;
  children?: React.ReactNode;
}) {
  const orientation = valueAxis === "y" ? "vertical" : "horizontal";
  const chart = useCartesianChartContext();
  // Outside a horizontal chart a horizontal group draws nothing.
  const active = valueAxis === "y" || chart.orientation === "horizontal";
  const bars: BarProps[] = [];
  React.Children.forEach(children, (child) => {
    if (React.isValidElement<BarProps>(child) && child.type === barType) {
      bars.push(child.props);
    }
  });

  // The children's points, in a new list on every render: compared series
  // by series so the paths are not rebuilt on every render. React retries
  // a render with the same children, so a changed list is stored in one
  // retry.
  const points = useStableValue(
    bars.map((bar) => bar.points),
    isSameElements,
  );
  const { paths, barWidth, groupWidth, gapWidth, baselinePx, drawnPoints } =
    useBarGroupPathsCore({
      valueAxis,
      points,
      chartBounds,
      betweenGroupPadding,
      withinGroupPadding,
      roundedCorners,
      customBarWidth,
      barCount,
      baseline,
      minBarLength,
    });

  const hitShapeRegistry = useMarkHitShapeRegistry(orientation);
  const hitShapes = React.useMemo(
    () =>
      hitShapeRegistry
        ? getBarGroupHitShapes({
            points: drawnPoints,
            basePx: baselinePx,
            barWidth,
            groupWidth,
            gapWidth,
            orientation,
          })
        : null,
    [
      baselinePx,
      barWidth,
      drawnPoints,
      gapWidth,
      groupWidth,
      hitShapeRegistry,
      orientation,
    ],
  );
  useCartesianHitShapes(hitShapeRegistry, hitShapes);

  const onBarSizeChangeRef = useFunctionRef(onBarSizeChange);
  React.useEffect(() => {
    if (!active) return;
    onBarSizeChangeRef.current?.({ barWidth, groupWidth, gapWidth });
  }, [active, barWidth, gapWidth, groupWidth, onBarSizeChangeRef]);

  if (!active) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        'HorizontalBarGroup must be rendered inside a CartesianChart with orientation="horizontal".',
      );
    }
    return null;
  }

  // If no bars, short-circuit
  const firstBar = bars[0];
  if (!firstBar) return null;

  return (
    <>
      {bars.map((props, i) => (
        <BarGroupPathContext.Provider key={i} value={paths[i]}>
          {React.createElement(barType, props)}
        </BarGroupPathContext.Provider>
      ))}
      {/* Labels after every bar, so a neighbouring bar never covers one. */}
      {bars.map(({ labels }, i) => {
        const points = drawnPoints[i];
        return labels && points ? (
          <BarGraphLabels
            key={`labels-${i}`}
            points={getBarGroupLabelPoints(
              points,
              valueAxis === "y" ? "x" : "y",
              getBarGroupOffset({
                groupWidth,
                barWidth,
                gapWidth,
                barIndex: i,
              }) +
                barWidth / 2,
            )}
            chartBounds={chartBounds}
            barWidth={barWidth}
            options={labels}
            seriesIndex={i}
            baselinePx={baselinePx[i]}
          />
        ) : null;
      })}
    </>
  );
}
