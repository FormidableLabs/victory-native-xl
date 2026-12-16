import React from "react";
import { Pie, PolarChart, usePolarChartContext } from "victory-native";
import type { PolarChartContextValue } from "victory-native";

const DATA = [
  { label: "a", value: 1, color: "#E45756" },
  { label: "b", value: 2, color: "#4C78A8" },
];

/** Reports `usePolarChartContext()` on every render. */
export const ContextProbe = ({
  onValue,
}: {
  onValue: (value: PolarChartContextValue) => void;
}) => {
  onValue(usePolarChartContext());
  return null;
};

/** Headless at `explicitSize`, or measured by layout without one. */
export const contextPolarChart = ({
  onValue,
  explicitSize,
}: {
  onValue: (value: PolarChartContextValue) => void;
  explicitSize?: { width: number; height: number };
}) => {
  const children = [
    <Pie.Chart key="pie" />,
    <ContextProbe key="probe" onValue={onValue} />,
  ];
  return explicitSize ? (
    <PolarChart
      data={DATA}
      labelKey="label"
      valueKey="value"
      colorKey="color"
      explicitSize={explicitSize}
      headless
    >
      {children}
    </PolarChart>
  ) : (
    <PolarChart data={DATA} labelKey="label" valueKey="value" colorKey="color">
      {children}
    </PolarChart>
  );
};
