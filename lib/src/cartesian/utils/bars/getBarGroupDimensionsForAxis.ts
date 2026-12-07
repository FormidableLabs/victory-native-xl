export type GetBarGroupDimensionsForAxisArgs = {
  axisStart: number;
  axisEnd: number;
  betweenGroupPadding: number;
  withinGroupPadding: number;
  groupCount: number;
  barsPerGroup: number;
  customBarWidth?: number;
  barCount?: number;
  /** The band step in px in band mode. */
  bandStep?: number;
};

export const getBarGroupDimensionsForAxis = ({
  axisStart,
  axisEnd,
  betweenGroupPadding,
  withinGroupPadding,
  groupCount,
  barsPerGroup,
  customBarWidth,
  barCount,
  bandStep,
}: GetBarGroupDimensionsForAxisArgs) => {
  // In band mode the group slot is a share of the band.
  const groupWidth =
    bandStep !== undefined
      ? (1 - betweenGroupPadding) * bandStep
      : ((1 - betweenGroupPadding) * (axisEnd - axisStart)) /
        Math.max(1, groupCount);
  const denominator =
    barCount && barCount > 0 ? barCount : Math.max(1, barsPerGroup);
  const barWidth =
    customBarWidth !== undefined
      ? customBarWidth
      : ((1 - withinGroupPadding) * groupWidth) / denominator;
  const gapWidth =
    (groupWidth - barWidth * barsPerGroup) / Math.max(1, barsPerGroup - 1);

  return { barWidth, groupWidth, gapWidth };
};
