import { isList } from "../utils/tuples";

type Dimension = "x" | "y";

/**
 * The viewport settings a chart's `transformConfig` asks for, as primitives,
 * so settings memoized on them stay put while the config is a new inline
 * literal each render. Pan is on unless `pan.enabled` is false, on both
 * dimensions unless `pan.dimensions` names fewer; momentum is on when given
 * and not false.
 */
export const getTransformConfigInput = (
  transformConfig:
    | {
        pan?: {
          enabled?: boolean;
          dimensions?: Dimension | readonly Dimension[];
        };
        overscroll?: "clamp" | "rubberBand";
        momentum?: boolean | { deceleration?: number };
      }
    | undefined,
) => {
  const overscroll = transformConfig?.overscroll;
  const momentum = transformConfig?.momentum;
  const momentumOn = momentum !== undefined && momentum !== false;
  const deceleration =
    typeof momentum === "object" ? momentum.deceleration : undefined;
  const panOn = transformConfig?.pan?.enabled !== false;
  const panDimensions = transformConfig?.pan?.dimensions;
  const panList =
    panDimensions === undefined || isList(panDimensions)
      ? panDimensions
      : [panDimensions];
  const panX = panList === undefined || panList.includes("x");
  const panY = panList === undefined || panList.includes("y");
  return { overscroll, momentumOn, deceleration, panOn, panX, panY };
};
