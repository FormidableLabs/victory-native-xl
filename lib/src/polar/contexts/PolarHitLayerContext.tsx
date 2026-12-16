import * as React from "react";
import { type SharedValue, useSharedValue } from "react-native-reanimated";
import type { PolarHitLayer } from "../utils/getPolarPressHit";

/**
 * The hit layers of a `PolarChart`'s `Pie.Chart`s. The chart owns it; each
 * `Pie.Chart` registers its layer, republishes it when its slices change, and
 * removes it on unmount. Internal.
 */
export type PolarHitLayerRegistry = {
  /**
   * The registered layers in draw order, for the press worklets; each
   * layer's `order` is its index here.
   */
  layers: SharedValue<PolarHitLayer[]>;
  /** Bumped on every registration, update or removal (LAYOUT_CHANGED). */
  version: SharedValue<number>;
  /** A new registration's id: lower registered earlier. */
  nextOrder: () => number;
  /**
   * Publish the layer for registration `order` at draw `slot`, or remove it
   * with `null`.
   */
  set: (order: number, layer: PolarHitLayer | null, slot?: number) => void;
};

const PolarHitLayerContext = React.createContext<
  PolarHitLayerRegistry | undefined
>(undefined);

export const PolarHitLayerProvider = PolarHitLayerContext.Provider;

const PolarDrawSlotContext = React.createContext(0);

/**
 * `children` with each element's place in the draw order in context (depth
 * first, into Fragments), so a `Pie.Chart` that remounts in the same place
 * keeps its hit order. The `Pie.Chart`s one component renders share its slot
 * and keep mount order among themselves.
 */
export const withPolarDrawSlots = (children: React.ReactNode) => {
  let slot = 0;
  const visit = (nodes: React.ReactNode): React.ReactNode =>
    React.Children.map(nodes, (child) => {
      if (!React.isValidElement<{ children?: React.ReactNode }>(child)) {
        return child;
      }
      if (child.type === React.Fragment) {
        const { children: inner } = child.props;
        return React.cloneElement(child, undefined, visit(inner));
      }
      slot += 1;
      return (
        <PolarDrawSlotContext.Provider value={slot}>
          {child}
        </PolarDrawSlotContext.Provider>
      );
    });
  return visit(children);
};

/** Create the registry; its identity is stable for the chart's lifetime. */
export const usePolarHitLayerRegistry = (): PolarHitLayerRegistry => {
  const layers = useSharedValue<PolarHitLayer[]>([]);
  const version = useSharedValue(0);
  // The JS side of the registry: the source of truth the shared value
  // mirrors, so publishing never reads a shared value on the JS thread.
  const [registry] = React.useState(() => {
    const byOrder = new Map<number, { layer: PolarHitLayer; slot: number }>();
    const counts = { orders: 0, published: 0 };
    return {
      nextOrder: () => {
        counts.orders += 1;
        return counts.orders - 1;
      },
      publish: (
        target: SharedValue<PolarHitLayer[]>,
        bump: SharedValue<number>,
        order: number,
        layer: PolarHitLayer | null,
        slot: number,
      ) => {
        if (layer) byOrder.set(order, { layer, slot });
        else if (!byOrder.delete(order)) return;
        target.value = [...byOrder.entries()]
          .sort(([a, x], [b, y]) => x.slot - y.slot || a - b)
          .map(([, entry], index) => ({ ...entry.layer, order: index }));
        counts.published += 1;
        bump.value = counts.published;
      },
    };
  });

  return React.useMemo(
    () => ({
      layers,
      version,
      nextOrder: registry.nextOrder,
      set: (order, layer, slot = 0) =>
        registry.publish(layers, version, order, layer, slot),
    }),
    [layers, version, registry],
  );
};

/**
 * Register a `Pie.Chart`'s hit layer with the surrounding `PolarChart` while
 * it is mounted. `layer` should change identity only when its slices or
 * geometry change.
 */
export const usePolarHitLayer = (layer: PolarHitLayer) => {
  const registry = React.useContext(PolarHitLayerContext);
  const slot = React.useContext(PolarDrawSlotContext);
  const orderRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!registry) return;
    if (orderRef.current === null) orderRef.current = registry.nextOrder();
    registry.set(orderRef.current, layer, slot);
  }, [registry, layer, slot]);

  React.useEffect(
    () => () => {
      if (registry && orderRef.current !== null) {
        registry.set(orderRef.current, null);
      }
    },
    [registry],
  );
};
