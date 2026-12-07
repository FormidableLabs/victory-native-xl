import * as React from "react";
import type { CanvasRef } from "react-native-skia";
import type { SharedValue } from "react-native-reanimated";

/**
 * Hands a chart's actions to its `ref` and `actionsRef`. The `ref` gets the
 * canvas and the JS actions; a ref `actionsRef` gets the JS actions; a
 * shared-value `actionsRef` gets the worklet actions, and `null` when the
 * chart unmounts or the shared value is replaced.
 */
export const useChartActionsHandle = <Actions>({
  ref,
  canvasRef,
  actionsRef,
  chartActions,
  jsChartActions,
}: {
  ref: React.Ref<{ canvas: CanvasRef | null; actions: Actions }> | undefined;
  /** The chart's own canvas ref; it keeps its identity. */
  canvasRef: React.RefObject<CanvasRef | null>;
  actionsRef:
    | React.MutableRefObject<Actions | null>
    | SharedValue<Actions | null>
    | undefined;
  /** The actions as worklets. */
  chartActions: Actions;
  /** The actions for calls from JS. */
  jsChartActions: Actions;
}) => {
  React.useImperativeHandle(
    ref,
    () => ({ canvas: canvasRef.current, actions: jsChartActions }),
    [canvasRef, jsChartActions],
  );

  const mutableActionsRef =
    actionsRef && "current" in actionsRef ? actionsRef : undefined;
  const sharedActionsRef =
    actionsRef && "value" in actionsRef ? actionsRef : undefined;

  React.useImperativeHandle(mutableActionsRef, () => jsChartActions, [
    jsChartActions,
  ]);

  React.useEffect(() => {
    if (!sharedActionsRef) return;
    sharedActionsRef.set(chartActions);
    return () => {
      sharedActionsRef.set(null);
    };
  }, [chartActions, sharedActionsRef]);
};
