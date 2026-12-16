import * as React from "react";
import { type SharedValue, useSharedValue } from "react-native-reanimated";
import type { ChartHitShape } from "../utils/press/getChartShapeTapHit";

/**
 * The drawn shapes a tap with a `tap.target` hits.
 * The chart owns it; each registering mark publishes its shapes when its
 * geometry changes and removes them on unmount. Internal.
 */
export type CartesianHitShapeRegistry = {
  /** Every registered mark's shapes, for the tap worklet. Order is free. */
  shapes: SharedValue<ChartHitShape[]>;
  /** A new registration's id. */
  nextId: () => number;
  /** Publish the shapes for registration `id`, or remove them with `null`. */
  set: (id: number, shapes: readonly ChartHitShape[] | null) => void;
};

/**
 * The registry while the chart has a `tap.target` and a press state;
 * `undefined` otherwise, so marks build and register nothing.
 */
const CartesianHitShapeContext = React.createContext<
  CartesianHitShapeRegistry | undefined
>(undefined);

export const CartesianHitShapeProvider = CartesianHitShapeContext.Provider;

/** Create the registry; its identity is stable for the chart's lifetime. */
export const useCartesianHitShapeRegistry = (): CartesianHitShapeRegistry => {
  const shapes = useSharedValue<ChartHitShape[]>([]);
  // The JS side is the source of truth the shared value mirrors, so
  // publishing never reads a shared value on the JS thread.
  const [registry] = React.useState(() => {
    const byId = new Map<number, readonly ChartHitShape[]>();
    const counts = { ids: 0 };
    return {
      nextId: () => {
        counts.ids += 1;
        return counts.ids - 1;
      },
      publish: (
        target: SharedValue<ChartHitShape[]>,
        id: number,
        list: readonly ChartHitShape[] | null,
      ) => {
        if (list) byId.set(id, list);
        else if (!byId.delete(id)) return;
        target.value = [...byId.values()].flat();
      },
    };
  });

  return React.useMemo(
    () => ({
      shapes,
      nextId: registry.nextId,
      set: (id, list) => registry.publish(shapes, id, list),
    }),
    [shapes, registry],
  );
};

/**
 * The registry a mark registers with, or `undefined` when the chart's taps
 * do not read shapes. Marks build shapes only when it is set.
 */
export const useCartesianHitShapeRegistryContext = () =>
  React.useContext(CartesianHitShapeContext);

/**
 * Keep a mark's shapes in `registry` while it is mounted. `shapes` should
 * change identity only when the mark's geometry changes; `null` removes
 * them.
 */
export const useCartesianHitShapes = (
  registry: CartesianHitShapeRegistry | undefined,
  shapes: readonly ChartHitShape[] | null,
) => {
  const idRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!registry) return;
    if (shapes) {
      if (idRef.current === null) idRef.current = registry.nextId();
      registry.set(idRef.current, shapes);
    } else if (idRef.current !== null) {
      registry.set(idRef.current, null);
    }
  }, [registry, shapes]);

  React.useEffect(
    () => () => {
      if (registry && idRef.current !== null) {
        registry.set(idRef.current, null);
      }
    },
    [registry],
  );
};
