import { PLOT_WINDOW_TOLERANCE } from "./plotWindow";

/**
 * Where an axis label centred on its tick goes, along the axis: it shows
 * while the tick is inside the plot (`min` to `max`), and it starts where it
 * stays inside the plot, clamped at both ends. `size` is its length along
 * the axis. A label longer than the plot starts at `min`.
 */
export const placeEdgeLabel = ({
  tickPosition,
  size,
  min,
  max,
}: {
  tickPosition: number;
  size: number;
  min: number;
  max: number;
}) => {
  "worklet";
  const start = tickPosition - size / 2;
  const maxStart = max - size;
  // A tick this close past a plot edge is on it: the window ticks reach as
  // far (plotWindow.ts), and a scale can put an edge tick a few 1e-14 px
  // outside.
  const tolerance = PLOT_WINDOW_TOLERANCE * (max - min);
  return {
    start: maxStart < min ? min : Math.min(Math.max(start, min), maxStart),
    /** The tick positions at which the label shows, both ends included. */
    visible: { min: min - tolerance, max: max + tolerance },
    isTickInside:
      tickPosition >= min - tolerance && tickPosition <= max + tolerance,
  };
};
