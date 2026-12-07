/**
 * Indicators computed in example code: simple moving average, Bollinger
 * bands and daily returns. victory-native draws them; it does not compute
 * them. Each result has one entry per input value, `null` until the window
 * is full, so it lines up with the sessions it came from.
 */

/** Mean of the last `window` values at each index. */
export function movingAverage(values: readonly number[], window: number) {
  const result: (number | null)[] = [];
  let sum = 0;
  values.forEach((value, index) => {
    sum += value;
    const leaving = values[index - window];
    if (leaving !== undefined) sum -= leaving;
    result.push(index >= window - 1 ? sum / window : null);
  });
  return result;
}

/** Bollinger bands: the moving average ± `width` standard deviations. */
export function bollingerBands(
  values: readonly number[],
  window = 20,
  width = 2,
) {
  const middle = movingAverage(values, window);
  const upper: (number | null)[] = [];
  const lower: (number | null)[] = [];
  for (let index = 0; index < values.length; index += 1) {
    const mean = middle[index];
    if (mean == null) {
      upper.push(null);
      lower.push(null);
      continue;
    }
    let squares = 0;
    for (const value of values.slice(index - window + 1, index + 1)) {
      squares += (value - mean) ** 2;
    }
    const deviation = Math.sqrt(squares / window);
    upper.push(mean + width * deviation);
    lower.push(mean - width * deviation);
  }
  return { middle, upper, lower };
}

/** Day-on-day change in percent; the first entry has no previous day. */
export function dailyReturns(closes: readonly number[]) {
  const result: number[] = [];
  let previous: number | undefined;
  for (const close of closes) {
    if (previous !== undefined) result.push((close / previous - 1) * 100);
    previous = close;
  }
  return result;
}
