import * as React from "react";
import { Path, Skia, type SkFont } from "react-native-skia";
import { Bar, binData, CartesianChart } from "victory-native";

// The snippets of website/docs/cartesian/guides/histogram.md compile.

declare const font: SkFont | null;
declare const RESPONSE_TIMES_MS: number[];
declare const AGES: number[];

const bins = binData(RESPONSE_TIMES_MS);

export function ResponseTimes() {
  return (
    <CartesianChart
      data={bins}
      xKey="x"
      yKeys={["count"]}
      categoryLayout="band"
      xAxis={{ font, formatXLabel: (x) => `${x}` }}
      yAxis={[{ font }]}
    >
      {({ points, chartBounds }) => (
        <Bar
          points={points.count}
          chartBounds={chartBounds}
          innerPadding={0}
          color="#16a34a"
        />
      )}
    </CartesianChart>
  );
}

const ageBins = binData(AGES, {
  thresholds: [18, 25, 35, 50, 65],
  domain: [0, 100],
});

export function AgeHistogram() {
  return (
    <CartesianChart
      data={ageBins}
      xKey="x"
      yKeys={["count"]}
      domain={{
        x: [ageBins[0]?.x0 ?? 0, ageBins[ageBins.length - 1]?.x1 ?? 1],
        y: [0],
      }}
    >
      {({ xScale, yScale }) => {
        const builder = Skia.PathBuilder.Make();
        for (const bin of ageBins) {
          const left = xScale(bin.x0);
          const top = yScale(bin.count);
          builder.addRect(
            Skia.XYWHRect(left, top, xScale(bin.x1) - left, yScale(0) - top),
          );
        }
        return <Path path={builder.build()} color="#16a34a" />;
      }}
    </CartesianChart>
  );
}
