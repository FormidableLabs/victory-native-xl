import React, {
  useContext,
  useMemo,
  createContext,
  type PropsWithChildren,
} from "react";

interface PolarChartContext {
  data: readonly Record<string, unknown>[];
  canvasSize: { width: number; height: number };
  labelKey: string;
  valueKey: string;
  colorKey: string;
}

const PolarChartContext = createContext<PolarChartContext | undefined>(
  undefined,
);

interface PolarChartProviderProps {
  data: readonly Record<string, unknown>[];
  canvasSize: { width: number; height: number };
  labelKey: string;
  valueKey: string;
  colorKey: string;
}

export const PolarChartProvider = (
  props: PropsWithChildren<PolarChartProviderProps>,
) => {
  const { children, data, canvasSize, labelKey, valueKey, colorKey } = props;
  const value = useMemo(
    () => ({ data, canvasSize, labelKey, valueKey, colorKey }),
    [data, canvasSize, labelKey, valueKey, colorKey],
  );

  return (
    <PolarChartContext.Provider value={value}>
      {children}
    </PolarChartContext.Provider>
  );
};

/** The full chart context: data, keys and canvas size. Internal. */
export const usePolarChartInternalContext = () => {
  const context = useContext(PolarChartContext);

  if (context === undefined) {
    throw new Error(
      "usePolarChartInternalContext must be used within a PolarChartProvider",
    );
  }

  return context;
};

/** What `usePolarChartContext` exposes. Fields may be added later. */
export type PolarChartContextValue = {
  /** The size the chart's canvas lays out with, px. */
  canvasSize: { width: number; height: number };
};

/**
 * The layout of the surrounding `PolarChart`, for custom drawing or
 * overlays in its children. Throws outside a `PolarChart`.
 */
export const usePolarChartContext = (): PolarChartContextValue => {
  const context = useContext(PolarChartContext);
  const width = context?.canvasSize.width ?? 0;
  const height = context?.canvasSize.height ?? 0;
  // Compared by value: the chart may pass a new size object each render.
  const value = React.useMemo(
    () => ({ canvasSize: { width, height } }),
    [width, height],
  );

  if (context === undefined) {
    throw new Error("usePolarChartContext must be used inside a PolarChart");
  }

  return value;
};
