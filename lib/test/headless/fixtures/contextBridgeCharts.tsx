import React from "react";
import {
  CartesianChart,
  Pie,
  PolarChart,
  useCartesianChartContext,
  useCartesianTransformContext,
  useChartTransformState,
  usePolarChartContext,
  type CartesianChartContextValue,
  type CartesianTransformContextValue,
} from "victory-native";
import { useCartesianAxisTransform } from "../../../src/cartesian/contexts/CartesianAxisTransformContext";
import { useCategoryBandStep } from "../../../src/cartesian/contexts/CategoryBandContext";
import {
  PolarHitLayerProvider,
  type PolarHitLayerRegistry,
} from "../../../src/polar/contexts/PolarHitLayerContext";

export const ThemeContext = React.createContext("default theme");
export const LocaleContext = React.createContext("default locale");

/**
 * What the components rendered inside the canvas observed.
 */
export type Observations = {
  renders: number;
  theme?: string;
  locale?: string;
  chart?: CartesianChartContextValue;
  transform?: CartesianTransformContextValue;
};

export const makeObservations = (): Observations => ({ renders: 0 });

const AppContextProbe = ({ seen }: { seen: Observations }) => {
  seen.renders += 1;
  seen.theme = React.useContext(ThemeContext);
  seen.locale = React.useContext(LocaleContext);
  return null;
};

const CartesianContextProbe = ({ seen }: { seen: Observations }) => {
  seen.chart = useCartesianChartContext();
  seen.transform = useCartesianTransformContext();
  return null;
};

const CARTESIAN_DATA = [
  { x: 1, y: 40 },
  { x: 2, y: 80 },
];

const POLAR_DATA = [
  { label: "a", value: 30, color: "#E45756" },
  { label: "b", value: 70, color: "#4C78A8" },
];

const SIZE = { width: 200, height: 120 };

type ChartFixtureProps = {
  seen: Observations;
  contexts?: React.ComponentProps<typeof PolarChart>["contexts"];
};

/**
 * Not headless: the chart mounts its own canvas, as it does in an app.
 */
export const CartesianFixture = ({ seen, contexts }: ChartFixtureProps) => (
  <CartesianChart
    data={CARTESIAN_DATA}
    xKey="x"
    yKeys={["y"]}
    explicitSize={SIZE}
    contexts={contexts}
    renderOutside={() => <CartesianContextProbe seen={seen} />}
  >
    {() => <AppContextProbe seen={seen} />}
  </CartesianChart>
);

export const PolarFixture = ({ seen, contexts }: ChartFixtureProps) => (
  <PolarChart
    data={POLAR_DATA}
    labelKey="label"
    valueKey="value"
    colorKey="color"
    explicitSize={SIZE}
    contexts={contexts}
  >
    <Pie.Chart />
    <AppContextProbe seen={seen} />
  </PolarChart>
);

/**
 * An app that provides two contexts above a chart. The chart element is
 * passed in, so that it keeps its identity when the app renders again with
 * new context values: only context can make the chart render again.
 */
export const App = ({
  theme,
  locale,
  children,
}: React.PropsWithChildren<{ theme: string; locale: string }>) => (
  <ThemeContext.Provider value={theme}>
    <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
  </ThemeContext.Provider>
);

/**
 * What a mark inside the canvas reads from the chart's internal contexts.
 */
export type InternalObservations = {
  bandStep?: number;
  axisMatrix?: unknown;
  canvasSize?: { width: number; height: number };
  hitLayers?: PolarHitLayerRegistry;
};

const CartesianInternalProbe = ({ seen }: { seen: InternalObservations }) => {
  seen.bandStep = useCategoryBandStep();
  seen.axisMatrix = useCartesianAxisTransform().matrix;
  return null;
};

/** A band chart with a transform state: every internal context has a value. */
export const CartesianInternalFixture = ({
  seen,
}: {
  seen: InternalObservations;
}) => {
  const { state } = useChartTransformState();
  return (
    <CartesianChart
      data={[
        { x: "a", y: 40 },
        { x: "b", y: 80 },
      ]}
      xKey="x"
      yKeys={["y"]}
      categoryLayout="band"
      explicitSize={SIZE}
      transformState={state}
    >
      {() => <CartesianInternalProbe seen={seen} />}
    </CartesianChart>
  );
};

// In React 19 a context's Provider is the context itself: a context whose
// Provider is `provider` holds the provider's value type.
const isContextOf = <T,>(
  value: unknown,
  provider: React.Provider<T>,
): value is React.Context<T> =>
  typeof value === "object" &&
  value !== null &&
  "Provider" in value &&
  value.Provider === provider;

const contextOf = <T,>(provider: React.Provider<T>): React.Context<T> => {
  const context: unknown = provider;
  if (isContextOf(context, provider)) return context;
  throw new Error("The provider is not its own context.");
};

const PolarHitLayerContext = contextOf(PolarHitLayerProvider);

const PolarInternalProbe = ({ seen }: { seen: InternalObservations }) => {
  seen.canvasSize = usePolarChartContext().canvasSize;
  seen.hitLayers = React.useContext(PolarHitLayerContext);
  return null;
};

export const PolarInternalFixture = ({
  seen,
}: {
  seen: InternalObservations;
}) => (
  <PolarChart
    data={POLAR_DATA}
    labelKey="label"
    valueKey="value"
    colorKey="color"
    explicitSize={SIZE}
  >
    <Pie.Chart />
    <PolarInternalProbe seen={seen} />
  </PolarChart>
);
