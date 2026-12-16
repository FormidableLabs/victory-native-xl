let warnedNotFinite = false;

/**
 * The inner radius in pixels, from pixels or a percentage string of the
 * radius. A value that does not parse as a finite number, or is at or past
 * the radius, gives 0.
 */
export const handleTranslateInnerRadius = (
  innerRadius: string | number,
  radius: number,
) => {
  const px =
    typeof innerRadius === "string"
      ? (parseFloat(innerRadius.replace("%", "")) / 100) * radius
      : innerRadius;
  if (!Number.isFinite(px)) {
    if (process.env.NODE_ENV !== "production" && !warnedNotFinite) {
      warnedNotFinite = true;
      console.warn(
        `PieChart: innerRadius ${String(innerRadius)} is not a number of pixels or a percentage; it is 0.`,
      );
    }
    return 0;
  }
  return px >= radius ? 0 : px;
};
