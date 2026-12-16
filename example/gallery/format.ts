/** U+2212 MINUS SIGN. A hyphen-minus is shorter and sits lower. */
export const MINUS = "−";

/**
 * A number with a typographic minus. `digits` fixes the decimals; without
 * it the number prints as is. A value that rounds to zero gets no sign.
 */
export const formatNumber = (value: number, digits?: number) => {
  const text =
    digits == null ? String(Math.abs(value)) : Math.abs(value).toFixed(digits);
  return `${value < 0 && Number(text) !== 0 ? MINUS : ""}${text}`;
};

/** A temperature such as "−4°". */
export const formatDegrees = (value: number, digits?: number) =>
  `${formatNumber(value, digits)}°`;
