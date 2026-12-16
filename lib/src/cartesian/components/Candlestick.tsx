import * as React from "react";
import { type PathProps, type SkPath } from "react-native-skia";
import type { ChartBounds, PointsArray } from "../../types";
import { MarkPath } from "./MarkPath";
import type { PathAnimationConfig } from "../../shared/animation/useAnimatedPath";
import {
  useCandlestickPaths,
  type CandlestickColors,
  type CandlestickOptionsFn,
  type CandlestickBodyPathOptions,
  type CandlestickWickPathOptions,
} from "../hooks/useCandlestickPaths";
import { useMarkHitShapeRegistry } from "../hooks/useMarkHitShapeRegistry";
import { useCartesianHitShapes } from "../contexts/CartesianHitShapeContext";
import { getCandlestickHitShapes } from "../utils/press/getMarkHitShapes";

type SharedPathOptions = Partial<
  Pick<PathProps, "blendMode" | "opacity" | "antiAlias">
>;

export type CandlestickProps = {
  openPoints: PointsArray;
  highPoints: PointsArray;
  lowPoints: PointsArray;
  closePoints: PointsArray;
  chartBounds: ChartBounds;
  candleWidth?: number;
  candleRatio?: number;
  candleCount?: number;
  minBodyHeight?: number;
  candleColors?: CandlestickColors;
  wickStrokeWidth?: number;
  candleOptions?: CandlestickOptionsFn;
  animate?: PathAnimationConfig;
} & SharedPathOptions;

type CandlestickPathProps = {
  path: SkPath;
  style: "fill" | "stroke";
  options: CandlestickBodyPathOptions | CandlestickWickPathOptions;
  sharedOptions: SharedPathOptions;
  animate?: PathAnimationConfig;
};

const CandlestickPath = ({
  path,
  style,
  options,
  sharedOptions,
  animate,
}: CandlestickPathProps) => {
  const { children, ...pathOptions } = options;

  return (
    <MarkPath
      path={path}
      style={style}
      {...sharedOptions}
      {...pathOptions}
      animate={animate}
    >
      {children}
    </MarkPath>
  );
};

export const Candlestick = ({
  openPoints,
  highPoints,
  lowPoints,
  closePoints,
  chartBounds,
  candleWidth,
  candleRatio,
  candleCount,
  minBodyHeight,
  candleColors,
  wickStrokeWidth,
  candleOptions,
  animate,
  blendMode,
  opacity,
  antiAlias,
}: CandlestickProps) => {
  const paths = useCandlestickPaths({
    openPoints,
    highPoints,
    lowPoints,
    closePoints,
    chartBounds,
    candleWidth,
    candleRatio,
    candleCount,
    minBodyHeight,
    candleColors,
    wickStrokeWidth,
    candleOptions,
  });
  const sharedOptions = { blendMode, opacity, antiAlias };

  const hitShapeRegistry = useMarkHitShapeRegistry("vertical");
  const { geometry } = paths;
  const hitShapes = React.useMemo(
    () => (hitShapeRegistry ? getCandlestickHitShapes(geometry) : null),
    [geometry, hitShapeRegistry],
  );
  useCartesianHitShapes(hitShapeRegistry, hitShapes);

  if (paths.mode === "custom") {
    return (
      <>
        {paths.candles.map((candle) => (
          <React.Fragment key={candle.key}>
            <CandlestickPath
              key={`${candle.key}-wick`}
              path={candle.wickPath}
              style="stroke"
              options={candle.wickOptions}
              sharedOptions={sharedOptions}
              animate={animate}
            />
            <CandlestickPath
              key={`${candle.key}-body`}
              path={candle.bodyPath}
              style="fill"
              options={candle.bodyOptions}
              sharedOptions={sharedOptions}
              animate={animate}
            />
          </React.Fragment>
        ))}
      </>
    );
  }

  return (
    <>
      {paths.groups.map((group) => (
        <React.Fragment key={group.key}>
          <CandlestickPath
            key={`${group.key}-wick`}
            path={group.wickPath}
            style="stroke"
            options={group.wickOptions}
            sharedOptions={sharedOptions}
            animate={animate}
          />
          <CandlestickPath
            key={`${group.key}-body`}
            path={group.bodyPath}
            style="fill"
            options={group.bodyOptions}
            sharedOptions={sharedOptions}
            animate={animate}
          />
        </React.Fragment>
      ))}
    </>
  );
};
