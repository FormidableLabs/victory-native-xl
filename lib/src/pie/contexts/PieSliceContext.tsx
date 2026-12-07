import React, {
  useContext,
  createContext,
  type PropsWithChildren,
} from "react";
import type { PieSliceData } from "../PieSlice";

interface PieSliceContext {
  slice: PieSliceData;
  /** Added after the chart's first render: an animated slice grows in. */
  entering: boolean;
  /** Where an entering slice grows from: the previous data's sweep end. */
  enterAngle: number;
}

const PieSliceContext = createContext<PieSliceContext | undefined>(undefined);

interface PieSliceProviderProps {
  slice: PieSliceData;
  entering?: boolean;
  enterAngle?: number;
}

export const PieSliceProvider = ({
  children,
  slice: _slice,
  entering = false,
  enterAngle: _enterAngle,
}: PropsWithChildren<PieSliceProviderProps>) => {
  // Defaulted here, not in the parameters: a default that reads another
  // parameter is one React Compiler cannot compile.
  const enterAngle = _enterAngle ?? _slice.startAngle;
  return (
    <PieSliceContext.Provider value={{ slice: _slice, entering, enterAngle }}>
      {children}
    </PieSliceContext.Provider>
  );
};

export const usePieSliceContext = () => {
  const context = useContext(PieSliceContext);

  if (context === undefined) {
    throw new Error(
      "usePieSliceContext must be used within a PieSliceProvider",
    );
  }

  return context;
};
