import { getXAxisLabelPosition } from "./getXAxisLabelPosition";

/** The space between two labels, in pixels. */
export const CATEGORY_LABEL_GAP = 4;

/**
 * The horizontal room one x label needs next to the next one. A label
 * rotated by `rotate` degrees needs its rotated width, or less when its
 * height decides: rotated labels pack by their line height.
 */
export const getLabelFootprint = (
  width: number,
  height: number,
  rotate = 0,
) => {
  const radians = (Math.PI / 180) * rotate;
  const sin = Math.abs(Math.sin(radians));
  const cos = Math.abs(Math.cos(radians));
  if (sin < 1e-6) return width;
  return Math.min(width * cos + height * sin, height / sin);
};

/**
 * The smallest stride N for which the category labels at the multiples of
 * N in `indexes` (consecutive category indexes, in order) fit the plot
 * without overlapping. The labels are placed as the x axis places them:
 * `labelWidth` wide (unrotated), centred on `position(index)` and kept
 * inside `plot`, then turned about that centre. Each one needs `footprint`
 * of room and `CATEGORY_LABEL_GAP` before the next. The stride counts from
 * category 0, not from the first index, so a window of `indexes` that
 * moves keeps the same categories labelled. At most `indexes.length`, so at
 * least one label stays.
 */
export const getFittedCategoryStride = ({
  indexes,
  position,
  plot,
  labelWidth,
  footprint,
}: {
  indexes: readonly number[];
  position: (index: number) => number;
  plot: readonly [number, number];
  labelWidth: number;
  footprint: number;
}): number => {
  const count = indexes.length;
  const first = indexes[0];
  const last = indexes[count - 1];
  if (count <= 1 || first === undefined || last === undefined) return 1;
  if (!(footprint > 0)) return 1;
  const left = Math.min(...plot);
  const right = Math.max(...plot);
  const need = footprint + CATEGORY_LABEL_GAP - 1e-6;
  const centre = (index: number) =>
    getXAxisLabelPosition({
      tickPosition: position(index),
      labelWidth,
      chartBounds: { left, right },
    }).labelCenterX;
  const fits = (stride: number) => {
    // Only the labelled categories, stopping at the first pair too close:
    // a plot with no width yet fails every stride at its first pair.
    const from = Math.ceil(first / stride) * stride;
    let previous = from <= last ? centre(from) : 0;
    for (let tick = from + stride; tick <= last; tick += stride) {
      const next = centre(tick);
      if (next - previous < need) return false;
      previous = next;
    }
    return true;
  };
  for (let stride = 1; stride < count; stride++) {
    if (fits(stride)) return stride;
  }
  return count;
};

/**
 * The smallest stride N whose labels, `step` pixels apart per category,
 * leave `footprint` and `CATEGORY_LABEL_GAP`. It ignores where the window
 * starts, so a pan keeps it; `dropCollidingEdgeTicks` handles the labels the
 * axis pushes inside the plot at its ends.
 */
export const getSpacedCategoryStride = ({
  step,
  footprint,
  count,
}: {
  step: number;
  footprint: number;
  count: number;
}) => {
  if (!(footprint > 0) || !(step > 0)) return 1;
  const stride = Math.ceil((footprint + CATEGORY_LABEL_GAP - 1e-6) / step);
  return Math.min(Math.max(1, count), Math.max(1, stride));
};

/**
 * How many labels to drop at the start and at the end of a row of labels,
 * in order along the axis: drop an end label while the plot edge moved it
 * and it is less than `need` from its neighbour, and keep at least one.
 * Labels the edge did not move stay, also when a zoom out brings them too
 * close.
 */
const countCollidingEdgeLabels = (
  centres: readonly number[],
  moved: readonly boolean[],
  need: number,
) => {
  "worklet";
  let first = 0;
  let last = centres.length - 1;
  while (last > first && moved[first]) {
    const from = centres[first];
    const to = centres[first + 1];
    if (from === undefined || to === undefined || !(to - from < need)) break;
    first++;
  }
  while (last > first && moved[last]) {
    const from = centres[last - 1];
    const to = centres[last];
    if (from === undefined || to === undefined || !(to - from < need)) break;
    last--;
  }
  return [first, centres.length - 1 - last] as const;
};

/** Where the axis centres a label, and whether the plot edge moved it. */
const placeLabel = (
  tickPosition: number,
  labelWidth: number,
  left: number,
  right: number,
) => {
  "worklet";
  const { labelX, labelCenterX } = getXAxisLabelPosition({
    tickPosition,
    labelWidth,
    chartBounds: { left, right },
  });
  return {
    centre: labelCenterX,
    moved: labelX !== tickPosition - labelWidth / 2,
  };
};

type EdgeLabelFit = {
  plot: readonly [number, number];
  labelWidth: number;
  footprint: number;
};

/**
 * `ticks` without an end label that the axis, by keeping it inside `plot`,
 * moves too close to its neighbour.
 */
export const dropCollidingEdgeTicks = (
  ticks: readonly number[],
  {
    position,
    plot,
    labelWidth,
    footprint,
  }: EdgeLabelFit & { position: (index: number) => number },
) => {
  const left = Math.min(...plot);
  const right = Math.max(...plot);
  const labels = ticks.map((tick) =>
    placeLabel(position(tick), labelWidth, left, right),
  );
  const [start, end] = countCollidingEdgeLabels(
    labels.map(({ centre }) => centre),
    labels.map(({ moved }) => moved),
    footprint + CATEGORY_LABEL_GAP - 1e-6,
  );
  return ticks.slice(start, ticks.length - end);
};

/**
 * The ticks whose labels `dropCollidingEdgeTicks` would drop, with the
 * ticks at `positions` (in order along the axis): of the ticks inside
 * `plot`, an end label that the plot edge moved too close to its neighbour,
 * then the next one while that holds for it too. For labels that follow a
 * live pan or zoom.
 */
export const getCollidingEdgeTicks = (
  ticks: readonly number[],
  positions: readonly number[],
  { plot, labelWidth, footprint }: EdgeLabelFit,
) => {
  "worklet";
  const left = Math.min(plot[0], plot[1]);
  const right = Math.max(plot[0], plot[1]);
  const inside: number[] = [];
  const centres: number[] = [];
  const moved: boolean[] = [];
  for (let i = 0; i < ticks.length; i++) {
    const at = positions[i];
    const tick = ticks[i];
    if (at === undefined || tick === undefined) continue;
    if (at >= left && at <= right) {
      const label = placeLabel(at, labelWidth, left, right);
      inside.push(tick);
      centres.push(label.centre);
      moved.push(label.moved);
    }
  }
  const [start, end] = countCollidingEdgeLabels(
    centres,
    moved,
    footprint + CATEGORY_LABEL_GAP - 1e-6,
  );
  return inside
    .slice(0, start)
    .concat(inside.slice(inside.length - end, inside.length));
};
