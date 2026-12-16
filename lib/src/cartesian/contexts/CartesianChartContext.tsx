import React, {
  useContext,
  useMemo,
  createContext,
  type PropsWithChildren,
} from "react";
import type { CartesianChartOrientation, ChartScale } from "../../types";

export type CartesianChartContextValue = {
  xScale: ChartScale;
  yScale: ChartScale;
  orientation: CartesianChartOrientation;
};

const CartesianChartContext = createContext<
  CartesianChartContextValue | undefined
>(undefined);

type YScales = readonly [ChartScale, ...ChartScale[]];

/** Every y axis's scale, in `yAxis` order. Internal: bars read it. */
const CartesianYScalesContext = createContext<YScales | undefined>(undefined);

interface CartesianChartProviderProps {
  xScale: ChartScale;
  yScale: ChartScale;
  /** Every y axis's scale, the first being `yScale`. */
  yScales?: YScales;
  orientation?: CartesianChartOrientation;
}

export const CartesianChartProvider = (
  props: PropsWithChildren<CartesianChartProviderProps>,
) => {
  const { children, xScale, yScale, yScales, orientation = "vertical" } = props;
  const value = useMemo(
    () => ({ xScale, yScale, orientation }),
    [xScale, yScale, orientation],
  );

  return (
    <CartesianChartContext.Provider value={value}>
      <CartesianYScalesContext.Provider value={yScales}>
        {children}
      </CartesianYScalesContext.Provider>
    </CartesianChartContext.Provider>
  );
};

/** The chart context, or `undefined` for a mark drawn outside a chart. */
export const useOptionalCartesianChartContext = () =>
  useContext(CartesianChartContext);

export const useCartesianChartContext = () => {
  const context = useOptionalCartesianChartContext();

  if (context === undefined) {
    throw new Error(
      "useCartesianChartContext must be used within a CartesianChartProvider",
    );
  }

  return context;
};

/**
 * Every y axis's scale, as `useCartesianYScales` gives it, or undefined
 * outside a chart.
 */
export const useOptionalCartesianYScales = (): YScales | undefined => {
  const context = useOptionalCartesianChartContext();
  const yScales = useContext(CartesianYScalesContext);
  const yScale = context?.yScale;
  const fallback = useMemo(
    () => (yScale ? ([yScale] as const) : undefined),
    [yScale],
  );
  return yScales ?? fallback;
};

/**
 * Every y axis's scale, in `yAxis` order; `[yScale]` without a list.
 * Pass it to `getYScaleOfPoints` for the scale of a mark's points.
 */
export const useCartesianYScales = (): YScales => {
  const { yScale } = useCartesianChartContext();
  const yScales = useContext(CartesianYScalesContext);
  const fallback = useMemo(() => [yScale] as const, [yScale]);
  return yScales ?? fallback;
};
