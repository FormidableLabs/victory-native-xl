import type { SkPath } from "react-native-skia";
import { useMemo } from "react";
import type { PieSliceData } from "../PieSlice";
import { buildSlicePath, getSliceGeometry } from "../utils/buildSlicePath";

type SlicePathArgs = {
  slice: PieSliceData;
};
export const useSlicePath = ({ slice }: SlicePathArgs): SkPath => {
  const path = useMemo(() => buildSlicePath(getSliceGeometry(slice)), [slice]);

  return path;
};
