import {
  binData,
  type BinDataOptions,
  type HistogramBin,
} from "victory-native";

// `binData` takes numbers and options with a count or thresholds and a domain,
// and returns bins ready for `CartesianChart`.

const bins: HistogramBin[] = binData([1, 2, 3]);
const first = bins[0];
if (first) {
  const edges: [number, number] = [first.x0, first.x1];
  const centre: number = first.x;
  const count: number = first.count;
  const values: number[] = first.values;
  void [edges, centre, count, values];
}

const byCount: BinDataOptions = { thresholds: 10 };
const byThresholds: BinDataOptions = { thresholds: [0, 5, 10] as const };
const withDomain: BinDataOptions = { domain: [0, 100], thresholds: 5 };
binData([1, 2, 3], byCount);
binData([1, 2, 3], byThresholds);
binData([1, 2, 3], withDomain);

// @ts-expect-error Values are numbers.
binData(["1", "2"]);
// @ts-expect-error The domain is a pair.
binData([1], { domain: [0] });
// @ts-expect-error A count is a number.
binData([1], { thresholds: "10" });
