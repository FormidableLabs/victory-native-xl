import {
  usePolarChartContext,
  type PolarChartContextValue,
} from "victory-native";

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
const assertType = <T extends true>(_value?: T) => {};

export function PolarChartContextTypes() {
  const context = usePolarChartContext();

  assertType<Equal<typeof context, PolarChartContextValue>>();
  assertType<
    Equal<
      PolarChartContextValue,
      { canvasSize: { width: number; height: number } }
    >
  >();
  const width: number = context.canvasSize.width;

  // @ts-expect-error the data and keys stay internal
  void context.data;
  // @ts-expect-error the data and keys stay internal
  void context.valueKey;

  return width > 0 ? null : null;
}
