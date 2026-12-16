import * as React from "react";
import { vec } from "react-native-skia";
import { PieSlice, type PieSliceData } from "./PieSlice";
import { handleTranslateInnerRadius } from "./utils/innerRadius";
import { getPieLayout } from "./utils/pieLayout";
import { computePieSlices } from "./utils/computePieSlices";
import { PieSliceProvider } from "./contexts/PieSliceContext";
import { usePolarChartInternalContext } from "../polar/contexts/PolarChartContext";
import { usePolarHitLayer } from "../polar/contexts/PolarHitLayerContext";
import { createPolarHitLayer } from "../polar/utils/getPolarPressHit";

const CIRCLE_SWEEP_DEGREES = 360;

type PieChartProps = {
  children?: (args: {
    slice: PieSliceData & { index: number };
  }) => React.ReactNode;
  innerRadius?: number | string;
  circleSweepDegrees?: number;
  startAngle?: number;
  size?: number;
  /**
   * Degrees of gap between neighbouring slices, taken out of each positive
   * slice's slot, half at each end. Drawn angles stay proportional to the
   * values. Default 0.
   */
  padAngle?: number;
  /**
   * Corner radius in pixels for every slice corner, clamped per corner to
   * half the ring thickness and to what the slice's angle allows. Full
   * rings have no corners. Default 0.
   */
  cornerRadius?: number;
};

export const PieChart = (props: PieChartProps) => {
  const {
    innerRadius = 0,
    circleSweepDegrees = CIRCLE_SWEEP_DEGREES,
    startAngle = 0,
    children,
    size,
    padAngle = 0,
    cornerRadius = 0,
  } = props;
  const {
    canvasSize,
    data: _data,
    labelKey,
    valueKey,
    colorKey,
  } = usePolarChartInternalContext();

  const {
    center: { x: centerX, y: centerY },
    radius,
  } = getPieLayout({ canvasSize, size });
  const innerRadiusPx = handleTranslateInnerRadius(innerRadius, radius);

  // getPieLayout returns a new center point on every render, so depend on its
  // coordinates. Otherwise every parent render rebuilds every slice path and
  // restarts slice animations.
  const data = React.useMemo(
    () =>
      computePieSlices({
        data: _data,
        valueKey,
        labelKey,
        colorKey,
        startAngle,
        circleSweepDegrees,
        innerRadius: innerRadiusPx,
        radius,
        center: vec(centerX, centerY),
        padAngle,
        cornerRadius,
      }),
    [
      _data,
      valueKey,
      labelKey,
      colorKey,
      startAngle,
      circleSweepDegrees,
      innerRadiusPx,
      radius,
      centerX,
      centerY,
      padAngle,
      cornerRadius,
    ],
  );

  // Slices at an index the previous slices did not have mount after the first
  // render, and an animated one grows in from the end of the previous sweep, or
  // from startAngle when there were no slices. Only the previous count and
  // sweep end are kept, in state so rendering stays pure; new values at the
  // same indexes that end the sweep at the same angle update nothing.
  const count = data.length;
  const endAngle = data[count - 1]?.endAngle ?? startAngle;
  const [previous, setPrevious] = React.useState({
    count,
    endAngle,
    enterFrom: count,
    enterAngle: startAngle,
  });
  let { enterFrom, enterAngle } = previous;
  if (previous.count !== count || !Object.is(previous.endAngle, endAngle)) {
    enterFrom = previous.count;
    enterAngle = previous.endAngle;
    setPrevious({ count, endAngle, enterFrom, enterAngle });
  }
  // Entering lasts only for the render that adds the index: once that render
  // has committed (and its animated slices have started growing), a slice
  // mounted later, such as one whose `animate` is turned on, starts at its
  // target. One extra render, and only when indexes were added.
  React.useEffect(() => {
    if (enterFrom < count) {
      setPrevious((current) =>
        current.count === count ? { ...current, enterFrom: count } : current,
      );
    }
  }, [count, enterFrom]);

  // The press geometry for the surrounding PolarChart; republished only
  // when the slices change.
  const hitLayer = React.useMemo(
    () =>
      createPolarHitLayer({
        order: 0,
        slices: data,
        center: { x: centerX, y: centerY },
        innerRadius: innerRadiusPx,
        outerRadius: radius,
        startAngle,
        sweep: circleSweepDegrees,
      }),
    [
      data,
      centerX,
      centerY,
      innerRadiusPx,
      radius,
      startAngle,
      circleSweepDegrees,
    ],
  );
  usePolarHitLayer(hitLayer);

  return (
    <>
      {data.map((slice, index) => {
        return (
          <PieSliceProvider
            key={index}
            slice={slice}
            entering={index >= enterFrom}
            enterAngle={enterAngle}
          >
            {children ? children({ slice }) : <PieSlice />}
          </PieSliceProvider>
        );
      })}
    </>
  );
};
