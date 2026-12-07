/**
 * Commute share: how residents get to work, as horizontal bars with value
 * labels. Tap inside a bar to select it; tap it again to clear.
 *
 * Chart: horizontal bars. APIs: CartesianChart, HorizontalBar,
 * useChartPressState.
 * - `orientation="horizontal"` puts the `xKey` categories on screen y; the
 *   value axis is `xAxis` and `domain.x`.
 * - `chartPressConfig.tap.target: "mark"` selects only when the tap lands
 *   inside a drawn bar: a tap past the end of a short bar misses.
 */
import * as React from "react";
import { Text, View } from "react-native";
import { DashPathEffect, useFont } from "react-native-skia";
import {
  CartesianChart,
  HorizontalBar,
  useChartPressState,
} from "victory-native";
import inter from "../../../assets/inter-medium.ttf";
import {
  GalleryCard,
  GalleryScreen,
} from "../../../components/gallery/GalleryScreen";
import { commuteShares } from "../../../data/city/commute";
import { useChartTheme } from "../../../design";
import type { GalleryMeta } from "../../../gallery/meta";

export const meta = {
  id: "city/commute-share",
  title: "Commute share",
  summary:
    "How residents get to work as labelled horizontal bars; tap inside a bar to select it.",
  section: "city",
  chartType: "horizontal-bar",
  apis: ["CartesianChart", "HorizontalBar", "useChartPressState"],
  features: ["selection", "hit-target"],
  themes: ["default", "apple", "material"],
  route: "/gallery/city/commute-share",
} as const satisfies GalleryMeta;

const xMax =
  Math.ceil(Math.max(...commuteShares.map((s) => s.share)) / 10) * 10;

export default function CommuteShare() {
  const { colors, type, chart } = useChartTheme();
  const font = useFont(inter, chart.axis.fontSize);
  const [selected, setSelected] = React.useState<number | null>(null);
  const { state } = useChartPressState(
    { x: "", y: { share: 0 } },
    { onSelectionChange: setSelected },
  );

  const mode = selected == null ? undefined : commuteShares[selected];
  const corners = {
    topRight: chart.mark.barRadius,
    bottomRight: chart.mark.barRadius,
  };
  const gridDash = chart.grid.dash ? (
    <DashPathEffect intervals={[...chart.grid.dash]} />
  ) : undefined;

  return (
    <GalleryScreen title={meta.title} summary={meta.summary}>
      <GalleryCard>
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {mode ? mode.mode : "Tap inside a bar"}
        </Text>
        <Text
          testID="commute-share-callout"
          style={[type.display, { color: colors.text }]}
        >
          {mode ? `${mode.share.toFixed(1)}%` : "100%"}
          <Text
            style={[
              type.body,
              { color: colors.textMuted, lineHeight: undefined },
            ]}
          >
            {" "}
            of commutes
          </Text>
        </Text>
        <View style={{ height: 280 }}>
          <CartesianChart
            data={commuteShares}
            orientation="horizontal"
            xKey="mode"
            yKeys={["share"]}
            domain={{ x: [0, xMax] }}
            domainPadding={{ top: 20, bottom: 20, right: 8 }}
            chartPressState={state}
            chartPressConfig={{ tap: { target: "mark" } }}
            xAxis={{
              font,
              tickCount: xMax / 10 + 1,
              formatXLabel: (value) => `${value}%`,
              labelColor: chart.axis.labelColor,
              lineColor: chart.grid.color,
              lineWidth: chart.grid.width,
              linePathEffect: gridDash,
            }}
            yAxis={[
              {
                font,
                tickCount: commuteShares.length,
                labelColor: chart.axis.labelColor,
                lineWidth: 0,
                formatYLabel: (value) => String(value),
              },
            ]}
            frame={{ lineWidth: 0 }}
          >
            {({ points, chartBounds }) => (
              <>
                <HorizontalBar
                  points={points.share}
                  barCount={points.share.length}
                  chartBounds={chartBounds}
                  innerPadding={0.35}
                  color={chart.palette.categorical[0]}
                  opacity={selected == null ? 1 : chart.selection.dimOpacity}
                  roundedCorners={corners}
                  labels={{
                    position: "right",
                    font,
                    color: colors.textMuted,
                    formatLabel: (value) => `${Number(value).toFixed(1)}%`,
                  }}
                />
                {selected == null || !points.share[selected] ? null : (
                  <HorizontalBar
                    points={[points.share[selected]]}
                    barCount={points.share.length}
                    chartBounds={chartBounds}
                    innerPadding={0.35}
                    color={chart.palette.categorical[0]}
                    roundedCorners={corners}
                  />
                )}
              </>
            )}
          </CartesianChart>
        </View>
      </GalleryCard>
    </GalleryScreen>
  );
}
