import { Skia, type SkPath, type SkPathBuilder } from "react-native-skia";
import type { ScatterShape } from "../../components/Scatter";

const calculateStarPath = (
  centerX: number,
  centerY: number,
  radius: number,
  points: number,
): SkPath => {
  "worklet";
  const vectors: [number, number][] = [];
  for (let i = 0; i <= 2 * points; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const x = centerX + Math.cos(angle) * (i % 2 === 0 ? radius : radius / 2);
    const y = centerY + Math.sin(angle) * (i % 2 === 0 ? radius : radius / 2);
    vectors.unshift([x, y]);
  }

  const builder = Skia.PathBuilder.Make();
  const firstVec = vectors[0];
  firstVec && builder.moveTo(firstVec[0], firstVec[1]);
  for (const vec of vectors.slice(1)) {
    builder.lineTo(vec[0], vec[1]);
  }
  builder.close();
  return builder.build();
};

/**
 * One `Scatter` point. A worklet: geometry `"fixed"` adds the same shapes on
 * the UI thread, at mapped centres with the radius in pixels.
 */
export const addScatterShape = (
  builder: SkPathBuilder,
  shape: ScatterShape,
  x: number,
  y: number,
  r: number,
) => {
  "worklet";
  if (shape === "circle") builder.addCircle(x, y, r);
  else if (shape === "square")
    builder.addRect(Skia.XYWHRect(x - r, y - r, r * 2, r * 2));
  else if (shape === "star") builder.addPath(calculateStarPath(x, y, r, 5));
};
