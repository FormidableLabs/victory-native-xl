import * as React from "react";
import { useSharedValue } from "react-native-reanimated";
import {
  hasPressDataChanged,
  type PressDataContent,
} from "../../shared/press/hasPressDataChanged";
import type { ChartPlotMatrix } from "../../shared/viewport/useChartViewport";
import {
  usePressMachine,
  useWarnOnce,
} from "../../shared/press/usePressMachine";
import { toLabelField } from "../../utils/readField";
import type { PolarHitLayerRegistry } from "../contexts/PolarHitLayerContext";
import { createPolarPressAdapter } from "../utils/polarPressAdapter";
import type { PolarPressState } from "../utils/polarPressState";
import {
  DEFAULT_POLAR_PRESS_OPTIONS,
  getPolarPressKeys,
  type PolarPressOptions,
} from "../utils/polarPressSelection";

/**
 * What defines a polar chart's data for the press machine: the values and
 * labels in data order, plus the two keys. Colours are not content. Shaped as
 * the Cartesian content so the same comparison applies.
 */
export const getPolarPressDataContent = (
  data: readonly Record<string, unknown>[],
  labelKey: string,
  valueKey: string,
): PressDataContent => ({
  xKey: labelKey,
  yKeys: [valueKey],
  ix: data.map((datum) => toLabelField(datum[labelKey])),
  y: { [valueKey]: { i: data.map((datum) => Number(datum[valueKey])) } },
});

/** The press actions; `PolarActionsHandle` adds the chart's. */
export type PolarPressActions = {
  /** Select the slice at a data index on one of the chart's press states. */
  select: (state: PolarPressState, index: number) => void;
  /** Clear one of the chart's press states' selection. */
  clearSelection: (state: PolarPressState) => void;
};

/**
 * A `PolarChart`'s actions: change a press state's selection, and reset the pan
 * and zoom. The press actions do nothing, and warn once in development, for a
 * state that is not one of the chart's `chartPressState`, and `select` for an
 * index outside the data.
 */
export type PolarActionsHandle = PolarPressActions & {
  /**
   * Show the unzoomed chart. `animate: true` eases there over 300 ms.
   * Needs a `transformState`.
   */
  resetViewport: (options?: {
    animate?: boolean | { duration?: number };
  }) => void;
};

/**
 * The polar press lifecycle: the shared press machine with the polar
 * adapter. It publishes the selection keys and a content-gated data version
 * (DATA_CHANGED); a hit layer change is LAYOUT_CHANGED. Returns the worklet
 * the press gesture dispatches into, the model (for the gesture's pinch
 * check), and the actions.
 */
export const usePolarPress = ({
  chartPressState,
  data,
  labelKey,
  valueKey,
  registry,
  chartMatrix,
  options,
}: {
  chartPressState: PolarPressState | PolarPressState[] | undefined;
  data: readonly Record<string, unknown>[];
  labelKey: string;
  valueKey: string;
  registry: PolarHitLayerRegistry;
  /** The matrix the chart draws; undefined without a transformState. */
  chartMatrix: ChartPlotMatrix | undefined;
  options: PolarPressOptions;
}) => {
  const { layers, version: layoutVersion } = registry;

  // The selection keys (labels), published before the data version so a
  // DATA_CHANGED always remaps against the new labels. A new `data` array with
  // the same content, and the first publish after mount, are not changes.
  const dataVersion = useSharedValue(0);
  const pressKeys = useSharedValue<(number | string)[]>([]);
  const publishedRef = React.useRef<{
    content: PressDataContent;
    version: number;
  } | null>(null);
  React.useEffect(() => {
    const content = getPolarPressDataContent(data, labelKey, valueKey);
    const published = publishedRef.current;
    if (!published) {
      publishedRef.current = { content, version: 0 };
      pressKeys.value = getPolarPressKeys(data, labelKey);
    } else if (hasPressDataChanged(published.content, content)) {
      published.content = content;
      published.version += 1;
      pressKeys.value = getPolarPressKeys(data, labelKey);
      dataVersion.value = published.version;
    }
  }, [data, labelKey, valueKey, dataVersion, pressKeys]);

  // The chartPressConfig options, compared by value (the config is usually
  // an inline literal).
  const { tap, selectOnRelease, hover, pinchEnabled } = options;
  const pressOptions = useSharedValue<PolarPressOptions>(
    DEFAULT_POLAR_PRESS_OPTIONS,
  );
  React.useEffect(() => {
    pressOptions.value = { tap, selectOnRelease, hover, pinchEnabled };
  }, [pressOptions, tap, selectOnRelease, hover, pinchEnabled]);

  // Built from shared values only, so it keeps its identity.
  const adapter = React.useMemo(
    () => createPolarPressAdapter({ layers, pressKeys, pressOptions }),
    [layers, pressKeys, pressOptions],
  );
  const warn = useWarnOnce();
  const { dispatchPress, pressModel, pressActions, jsPressActions, pressSync } =
    usePressMachine({
      chartName: "PolarChart",
      chartPressState,
      adapter,
      dataVersion,
      layoutVersion,
      chartMatrix,
      warn,
    });

  return { dispatchPress, pressModel, pressActions, jsPressActions, pressSync };
};
