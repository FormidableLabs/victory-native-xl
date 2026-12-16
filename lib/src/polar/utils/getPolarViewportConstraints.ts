import {
  getViewportConstraints,
  type ViewportZoomInput,
} from "../../shared/viewport/viewportConstraints";
import {
  UNCONSTRAINED,
  type ViewportConstraints,
  type ViewportLayout,
} from "../../shared/viewport/viewportMath";

export type PolarViewportConstraintsInput = {
  zoom?: { x?: ViewportZoomInput; y?: ViewportZoomInput };
  bounds?: "canvas";
};

const identity = (value: number) => value;
const none = () => [];

/**
 * `PolarChart`'s `transformConfig.panBounds` and `zoomLimits` as viewport
 * constraints. The canvas is the plot, so `panBounds: "canvas"` is the
 * canvas extent through identity projections: [0, 1] on both axes.
 * `zoomLimits` has the Cartesian meaning.
 * No config is UNCONSTRAINED itself.
 */
export const getPolarViewportConstraints = (
  config: PolarViewportConstraintsInput | undefined,
  layout: ViewportLayout,
): ViewportConstraints => {
  if (!config?.bounds && !config?.zoom) return UNCONSTRAINED;
  const canvas = config.bounds === "canvas";
  return getViewportConstraints({
    config: {
      bounds: canvas
        ? {
            x: [layout.left, layout.left + layout.width],
            y: [layout.top, layout.top + layout.height],
          }
        : undefined,
      zoom: config.zoom,
    },
    layout,
    xScale: identity,
    yScale: identity,
    xPositions: none,
    yPositions: none,
  });
};
