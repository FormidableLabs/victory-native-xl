import type { MaybeNumber } from "../../../types";
import type { BarLabelContext } from "../../components/BarGraphLabels";

export const getBarLabelText = (
  value: MaybeNumber,
  formatLabel:
    | ((value: MaybeNumber, context: BarLabelContext) => string)
    | undefined,
  context: BarLabelContext,
) => {
  if (formatLabel) return formatLabel(value, context);
  return value == null ? "" : String(value);
};
